<?php

declare(strict_types=1);

require __DIR__.'/bootstrap.php';

use App\Application\Groceries\TickGroceryItem\TickGroceryItem;
use App\Application\Groceries\TickGroceryItem\TickGroceryItemHandler;
use App\Domain\Groceries\GroceryList;
use App\Domain\Identity\User;
use App\Domain\Stock\Item;
use App\Domain\Stock\Kind;
use App\Domain\Stock\Location;
use App\Domain\Stock\Unit;
use App\Kernel;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Driver\Connection as DriverConnection;
use Doctrine\DBAL\Driver\Middleware\AbstractConnectionMiddleware;
use Doctrine\DBAL\Driver\Middleware\AbstractStatementMiddleware;
use Doctrine\DBAL\Driver\Result;
use Doctrine\DBAL\Driver\Statement;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Ulid;

const APART = 'two taps on one row, one after the other, end as the last tap says';
const TOGETHER = 'two taps on one row, still on their way together, end as the last tap says';
const KNOWN = [TOGETHER => 'M4'];

final class Interruption
{
    public int $statements = 0;

    public function __construct(private readonly int $before, private readonly Closure $run)
    {
    }

    public function before(): void
    {
        if (++$this->statements === $this->before) {
            ($this->run)();
        }
    }
}

final class InterruptedStatement extends AbstractStatementMiddleware
{
    public function __construct(Statement $statement, private readonly Interruption $interruption)
    {
        parent::__construct($statement);
    }

    public function execute(): Result
    {
        $this->interruption->before();

        return parent::execute();
    }
}

final class InterruptedConnection extends AbstractConnectionMiddleware
{
    public function __construct(DriverConnection $connection, private readonly Interruption $interruption)
    {
        parent::__construct($connection);
    }

    public function prepare(string $sql): Statement
    {
        return new InterruptedStatement(parent::prepare($sql), $this->interruption);
    }

    public function query(string $sql): Result
    {
        $this->interruption->before();

        return parent::query($sql);
    }

    public function beginTransaction(): void
    {
        $this->interruption->before();
        parent::beginTransaction();
    }
}

$boot = static function (): array {
    $kernel = new Kernel('test', false);
    $kernel->boot();
    $services = $kernel->getContainer()->get('test.service_container');

    return [$services, $services->get(EntityManagerInterface::class)];
};
[$one, $phone] = $boot();
[$two, $other] = $boot();
$now = new DateTimeImmutable();
$tables = $phone->getConnection()->fetchFirstColumn("SELECT '\"' || table_name || '\"' FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'doctrine_migration_versions'");
$phone->getConnection()->executeStatement('TRUNCATE '.implode(', ', $tables).' CASCADE');
$user = User::join('formal', 'formal@muhmeal.test', 'Louis', $now);
$item = Item::add('Leeks', Kind::Ingredient, Location::Pantry, Unit::Piece, false, null, $now);
$list = new GroceryList([$item], $user, $now);
array_map($phone->persist(...), [$user, $item, $list]);
$phone->flush();
$row = $list->items()[0]->id();

$tap = static function ($services, EntityManagerInterface $em, bool $ticked) use ($row): void {
    $em->clear();
    $services->get(TickGroceryItemHandler::class)(new TickGroceryItem(Ulid::fromString((string) $row), $ticked));
};
$ticked = static fn (): bool => (bool) $other->getConnection()->fetchOne('SELECT ticked FROM grocery_item');

$connection = $phone->getConnection();
$driver = Closure::bind(fn (): DriverConnection => $this->_conn, $connection, Connection::class)();
$cases = [APART => 0, TOGETHER => 0];
$broken = [];
foreach ([[true, false], [false, true], [true, true], [false, false]] as [$first, $last]) {
    $said = sprintf('%s, then %s', $first ? 'tick' : 'untick', $last ? 'tick' : 'untick');
    $other->getConnection()->executeStatement('UPDATE grocery_item SET ticked = '.($first ? 'false' : 'true'));
    $tap($one, $phone, $first);
    $tap($two, $other, $last);
    ++$cases[APART];
    $ticked() === $last || $broken[APART] = [1 + ($broken[APART][0] ?? 0), sprintf('%s: ends %s', $said, $ticked() ? 'ticked' : 'unticked')];

    for ($before = 1;; ++$before) {
        $other->getConnection()->executeStatement('UPDATE grocery_item SET ticked = '.($first ? 'false' : 'true'));
        $interruption = new Interruption($before, static fn () => $tap($two, $other, $last));
        Closure::bind(function () use ($driver, $interruption): void {
            $this->_conn = new InterruptedConnection($driver, $interruption);
        }, $connection, Connection::class)();
        $tap($one, $phone, $first);
        Closure::bind(function () use ($driver): void {
            $this->_conn = $driver;
        }, $connection, Connection::class)();
        if ($interruption->statements < $before) {
            break;
        }
        ++$cases[TOGETHER];
        if ($ticked() !== $last) {
            $broken[TOGETHER] = [1 + ($broken[TOGETHER][0] ?? 0), sprintf('%s while the first request is before its statement %d: the row ends %s', $said, $before, $first ? 'ticked' : 'unticked')];
        }
    }
}
exit(verdict($cases, $broken, KNOWN));
