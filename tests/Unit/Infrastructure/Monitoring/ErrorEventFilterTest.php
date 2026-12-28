<?php

declare(strict_types=1);

namespace App\Tests\Unit\Infrastructure\Monitoring;

use App\Domain\Shared\Exception\InvalidDay;
use App\Domain\Shared\Exception\NotFound;
use App\Infrastructure\Monitoring\ErrorEventFilter;
use App\Infrastructure\Monitoring\ExceptionMessageScrubber;
use App\Tests\Support\DriverFailure;
use Doctrine\DBAL\Exception\ConnectionException;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Sentry\Event;
use Sentry\EventHint;
use Sentry\ExceptionDataBag;
use Symfony\Component\HttpClient\Exception\TransportException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\LogoutException;

final class ErrorEventFilterTest extends TestCase
{
    /**
     * @return iterable<string, array{\Throwable}>
     */
    public static function expected(): iterable
    {
        yield 'domain' => [new InvalidDay('x')];
        yield 'domain not found' => [new NotFound('item', 'x')];
        yield 'http not found' => [new NotFoundHttpException()];
        yield 'http forbidden' => [new AccessDeniedHttpException()];
        yield 'access denied' => [new AccessDeniedException()];
        yield 'authentication' => [new AuthenticationException()];
        yield 'sign-out' => [new LogoutException()];
        yield 'unique violation' => [new UniqueConstraintViolationException(new DriverFailure('duplicate key', '23505'), null)];
    }

    #[DataProvider('expected')]
    public function testItDropsWhatTheApplicationAnswersItself(\Throwable $exception): void
    {
        self::assertNull($this->filter(Event::createEvent(), $exception));
    }

    public function testItKeepsAServerFailure(): void
    {
        $event = Event::createEvent();

        self::assertSame($event, $this->filter($event, new ServiceUnavailableHttpException()));
    }

    public function testItKeepsAnEventWithoutException(): void
    {
        $event = Event::createEvent();

        self::assertSame($event, $this->filter($event));
    }

    public function testItRemovesWhatTheRequestCarries(): void
    {
        $event = Event::createEvent();
        $event->setRequest(['url' => 'https://muhmeal.test/login/check?code=1&state=2', 'method' => 'GET', 'headers' => [], 'cookies' => [], 'data' => [], 'query_string' => 'code=1', 'env' => []]);

        $this->filter($event);

        self::assertSame(['url' => 'https://muhmeal.test/login/check', 'method' => 'GET'], $event->getRequest());
    }

    public function testItRemovesTheLogContextAndTheCommandLine(): void
    {
        $event = Event::createEvent();
        $event->setExtra(['monolog.channel' => 'app', 'monolog.message' => 'Sync failed', 'monolog.context' => ['a' => 'b'], 'monolog.extra' => ['c' => 'd'], 'Full command' => 'app:x secret']);

        $this->filter($event);

        self::assertSame(['monolog.channel' => 'app', 'monolog.message' => 'Sync failed'], $event->getExtra());
    }

    /**
     * @return iterable<string, array{\Throwable}>
     */
    public static function carryingData(): iterable
    {
        $database = new ConnectionException(new DriverFailure('password=secret', '08006'), null);

        yield 'database' => [$database];
        yield 'plain PDO' => [new \PDOException('Key (email)=(someone@example.com)')];
        yield 'http client' => [new TransportException('https://shop.example/?token=abc')];
        yield 'caused by a database one' => [new \RuntimeException('Could not save: password=secret', previous: $database)];
    }

    #[DataProvider('carryingData')]
    public function testItSendsClassesInPlaceOfMessagesThatCarryData(\Throwable $exception): void
    {
        $event = Event::createEvent();
        $event->setExceptions(array_map(static fn (\Throwable $cause): ExceptionDataBag => new ExceptionDataBag($cause), $this->chain($exception)));
        $event->setExtra(['monolog.channel' => 'app', 'monolog.message' => 'Could not save: password=secret']);

        $this->filter($event, $exception);

        foreach ($event->getExceptions() as $bag) {
            self::assertSame($bag->getType(), $bag->getValue());
        }
        self::assertSame(['monolog.channel' => 'app'], $event->getExtra());
    }

    public function testItKeepsTheMessageOfAnotherFailure(): void
    {
        $exception = new \LogicException('broken invariant');
        $event = Event::createEvent();
        $event->setExceptions([new ExceptionDataBag($exception)]);

        $this->filter($event, $exception);

        self::assertSame('broken invariant', $event->getExceptions()[0]->getValue());
    }

    private function filter(Event $event, ?\Throwable $exception = null): ?Event
    {
        return (new ErrorEventFilter(new ExceptionMessageScrubber()))($event, EventHint::fromArray(null === $exception ? [] : ['exception' => $exception]));
    }

    /**
     * @return list<\Throwable>
     */
    private function chain(\Throwable $exception): array
    {
        $chain = [];
        for ($cause = $exception; null !== $cause; $cause = $cause->getPrevious()) {
            $chain[] = $cause;
        }

        return $chain;
    }
}
