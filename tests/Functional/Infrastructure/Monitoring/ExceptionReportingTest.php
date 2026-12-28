<?php

declare(strict_types=1);

namespace App\Tests\Functional\Infrastructure\Monitoring;

use App\Domain\Shared\Exception\InvalidDay;
use App\Domain\Shared\Exception\NotFound;
use App\Tests\Support\DriverFailure;
use App\Tests\Support\FakeErrorTransport;
use App\Tests\Support\SignsInClient;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\ConnectionException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use Psr\Log\LoggerInterface;
use Sentry\Event;
use Sentry\SentrySdk;
use Sentry\Serializer\PayloadSerializer;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\BrowserKit\Cookie;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\ArgvInput;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\NullOutput;
use Symfony\Component\EventDispatcher\EventDispatcherInterface;
use Symfony\Component\HttpKernel\Event\ControllerArgumentsEvent;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

final class ExceptionReportingTest extends WebTestCase
{
    use SignsInClient;

    private const string DSN = 'https://public@glitchtip.test/1';

    protected function setUp(): void
    {
        $this->setEnvironment('SENTRY_DSN', self::DSN);
    }

    protected function tearDown(): void
    {
        $this->setEnvironment('SENTRY_DSN', '');
        $this->setEnvironment('SENTRY_RELEASE', '');
        parent::tearDown();
    }

    #[RunInSeparateProcess]
    public function testAnUnhandledExceptionIsSentOnceWithItsRouteAndRelease(): void
    {
        $this->setEnvironment('SENTRY_RELEASE', 'v2026.12.27.1000');
        $client = self::createClient();
        $this->failWith(new \RuntimeException('boom'));

        $client->request('GET', '/login');

        self::assertResponseStatusCodeSame(500);
        self::assertCount(1, $this->events());
        $event = $this->events()[0];
        self::assertSame('v2026.12.27.1000', $event->getRelease());
        self::assertSame('test', $event->getEnvironment());
        self::assertSame('login', $event->getTags()['route']);
        self::assertSame(\RuntimeException::class, $event->getExceptions()[0]->getType());
        self::assertSame('boom', $event->getExceptions()[0]->getValue());
        self::assertNotNull($event->getExceptions()[0]->getStacktrace());
    }

    #[RunInSeparateProcess]
    public function testNothingOfTheUserOrTheRequestIsSent(): void
    {
        $secret = bin2hex(random_bytes(8));
        $client = self::createClient();
        $connection = self::getContainer()->get(Connection::class);
        $connection->beginTransaction();
        $user = self::createUser($secret.'@muhmeal.test', 'Name'.$secret);
        $client->loginUser(\App\Infrastructure\Security\SecurityUser::fromUser($user));
        $client->getCookieJar()->set(new Cookie('session_token', 'cookie'.$secret));
        $this->failWith(new \RuntimeException('boom'));
        $address = implode('.', [203, 0, 113, 77]);

        $client->request('POST', '/api/items?code=query'.$secret.'&state=s', server: ['HTTP_AUTHORIZATION' => 'Bearer header'.$secret, 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => $address], content: json_encode(['name' => 'body'.$secret, 'kind' => 'ingredient', 'location' => 'pantry', 'unit' => 'g'], \JSON_THROW_ON_ERROR));

        self::assertResponseStatusCodeSame(500);
        $event = $this->events()[0];
        $request = $event->getRequest();
        self::assertSame([], array_intersect_key($request, array_flip(['headers', 'cookies', 'data', 'query_string', 'env'])));
        self::assertIsString($request['url']);
        self::assertStringEndsWith('/api/items', $request['url']);
        self::assertNull($event->getUser());
        $payload = $this->payload($event);
        self::assertStringNotContainsString($secret, $payload);
        self::assertStringNotContainsString((string) $user->id(), $payload);
        self::assertStringNotContainsString($address, $payload);
        $connection->rollBack();
    }

    public function testArgumentsOfTheStackAreNotSent(): void
    {
        ini_set('zend.exception_ignore_args', '0');
        $secret = bin2hex(random_bytes(8));
        $client = self::createClient();
        $this->failWith(self::failureWithArgument($secret));

        $client->request('GET', '/login');

        $frames = $this->events()[0]->getExceptions()[0]->getStacktrace()?->getFrames() ?? [];
        self::assertNotSame([], $frames);
        foreach ($frames as $frame) {
            self::assertSame([], $frame->getVars());
        }
        self::assertStringNotContainsString($secret, $this->payload($this->events()[0]));
    }

    /**
     * @return iterable<string, array{\Throwable, int}>
     */
    public static function refusals(): iterable
    {
        yield 'domain exception' => [new InvalidDay('x'), 422];
        yield 'not found' => [new NotFound('item', 'x'), 404];
        yield 'too many requests' => [new HttpException(429), 429];
        yield 'access refused' => [new AccessDeniedException(), 403];
    }

    #[DataProvider('refusals')]
    public function testAnExpectedRefusalIsNotSent(\Throwable $exception, int $status): void
    {
        $client = self::signedInClient();
        $this->failWith($exception);

        $client->request('GET', '/login');

        self::assertResponseStatusCodeSame($status);
        self::assertSame([], $this->events());
    }

    public function testASignInRefusalIsNotSent(): void
    {
        $client = self::createClient();

        $client->request('GET', '/login/check?state=unknown&code=x');

        self::assertResponseRedirects('/login');
        self::assertSame([], $this->events());
    }

    /**
     * @return iterable<string, array{array<string, string>}>
     */
    public static function refusedSignOuts(): iterable
    {
        yield 'wrong token' => [['_csrf_token' => 'wrong']];
        yield 'no token' => [[]];
    }

    /**
     * @param array<string, string> $parameters
     */
    #[DataProvider('refusedSignOuts')]
    public function testARefusedSignOutIsNotSent(array $parameters): void
    {
        $client = self::signedInClient();

        $client->request('POST', '/logout', $parameters);

        self::assertResponseStatusCodeSame(403);
        self::assertSame([], $this->events());
    }

    public function testABotFollowingTheSignOutAddressSendsNothing(): void
    {
        $client = self::createClient();

        $client->request('GET', '/logout');

        self::assertResponseStatusCodeSame(405);
        self::assertSame([], $this->events());
    }

    public function testAServerHttpErrorIsSent(): void
    {
        $client = self::createClient();
        $this->failWith(new HttpException(503));

        $client->request('GET', '/login');

        self::assertCount(1, $this->events());
    }

    public function testARequestThatDoesNotFailCallsNothing(): void
    {
        $client = self::createClient();

        $client->request('GET', '/login');

        self::assertResponseRedirects();
        self::assertSame([], $this->events());
    }

    public function testAnUnreachableTrackerCostsAtMostTwoSeconds(): void
    {
        self::createClient();
        $options = SentrySdk::getClient()->getOptions();

        self::assertSame(1.0, (float) $options->getHttpConnectTimeout());
        self::assertSame(2.0, (float) $options->getHttpTimeout());
    }

    public function testAnErrorLogIsSentWithItsTextAndChannelButNotItsContext(): void
    {
        $secret = bin2hex(random_bytes(8));
        $this->logDuringARequest(static function (LoggerInterface $logger) use ($secret): void {
            $logger->warning('Sync is slow');
            $logger->error('Sync failed', ['email' => $secret]);
        });

        self::assertCount(1, $this->events());
        $event = $this->events()[0];
        self::assertSame('Sync failed', $event->getMessage());
        self::assertSame('app', $event->getExtra()['monolog.channel']);
        self::assertStringNotContainsString($secret, $this->payload($event));
    }

    public function testALoggedExceptionIsSentOnce(): void
    {
        $secret = bin2hex(random_bytes(8));
        $this->logDuringARequest(static fn (LoggerInterface $logger) => $logger->critical('Sync failed', ['exception' => new \RuntimeException('boom'), 'email' => $secret]));

        self::assertCount(1, $this->events());
        self::assertSame('boom', $this->events()[0]->getExceptions()[0]->getValue());
        self::assertStringNotContainsString($secret, $this->payload($this->events()[0]));
    }

    public function testALoggedDatabaseFailureLosesEveryMessage(): void
    {
        $secret = bin2hex(random_bytes(8));
        $exception = new ConnectionException(new DriverFailure('password='.$secret, '08006'), null);

        $this->logDuringARequest(static fn (LoggerInterface $logger) => $logger->error('Could not save '.$secret, ['exception' => new \RuntimeException('Failed: '.$secret, previous: $exception)]));

        self::assertCount(1, $this->events());
        self::assertStringNotContainsString($secret, $this->payload($this->events()[0]));
    }

    public function testAFailingCommandIsSentWithoutItsArguments(): void
    {
        $secret = bin2hex(random_bytes(8));
        self::createClient();
        $application = new Application(self::$kernel ?? throw new \LogicException());
        $application->setAutoExit(false);
        $application->addCommand((new Command('app:boom'))
            ->addArgument('who', InputArgument::REQUIRED)
            ->addOption('note', null, InputOption::VALUE_REQUIRED)
            ->setCode(static fn (): int => throw new \RuntimeException('boom')));

        $application->run(new ArgvInput(['console', 'app:boom', 'who'.$secret, '--note=note'.$secret]), new NullOutput());

        self::assertCount(1, $this->events());
        self::assertSame('app:boom', $this->events()[0]->getTags()['console.command']);
        self::assertStringNotContainsString($secret, $this->payload($this->events()[0]));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function unusableDsns(): iterable
    {
        yield 'empty' => [''];
        yield 'malformed' => ['not a dsn'];
    }

    #[DataProvider('unusableDsns')]
    public function testTheAppAnswersWithoutAUsableDsn(string $dsn): void
    {
        $this->setEnvironment('SENTRY_DSN', $dsn);
        $client = self::createClient();

        $client->request('GET', '/login');

        self::assertResponseRedirects();
        self::assertNull(SentrySdk::getClient()->getOptions()->getDsn());
    }

    private static function failureWithArgument(string $argument): \RuntimeException
    {
        return new \RuntimeException('boom');
    }

    private function failWith(\Throwable $exception): void
    {
        self::getContainer()->get(EventDispatcherInterface::class)->addListener(KernelEvents::CONTROLLER_ARGUMENTS, static function (ControllerArgumentsEvent $event) use ($exception): void {
            if ($event->isMainRequest()) {
                throw $exception;
            }
        });
    }

    /**
     * @param \Closure(LoggerInterface): void $log
     */
    private function logDuringARequest(\Closure $log): void
    {
        $client = self::createClient();
        $logger = self::getContainer()->get('logger');
        self::getContainer()->get(EventDispatcherInterface::class)->addListener(KernelEvents::CONTROLLER_ARGUMENTS, static fn () => $log($logger));

        $client->request('GET', '/login');
    }

    /**
     * @return list<Event>
     */
    private function events(): array
    {
        $transport = self::getContainer()->get(FakeErrorTransport::class);
        self::assertInstanceOf(FakeErrorTransport::class, $transport);

        return $transport->events();
    }

    private function payload(Event $event): string
    {
        return (new PayloadSerializer(SentrySdk::getClient()->getOptions()))->serialize($event);
    }

    private function setEnvironment(string $name, string $value): void
    {
        $_ENV[$name] = $_SERVER[$name] = $value;
    }
}
