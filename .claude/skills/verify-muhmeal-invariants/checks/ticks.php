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
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Ulid;

const APART = 'two taps on one row, one after the other, end as the last tap says';
const KNOWN = [];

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

$cases = [APART => 0];
$broken = [];
foreach ([[true, false], [false, true], [true, true], [false, false]] as [$first, $last]) {
    $said = sprintf('%s, then %s', $first ? 'tick' : 'untick', $last ? 'tick' : 'untick');
    $other->getConnection()->executeStatement('UPDATE grocery_item SET ticked = '.($first ? 'false' : 'true'));
    $tap($one, $phone, $first);
    $tap($two, $other, $last);
    ++$cases[APART];
    $ticked() === $last || $broken[APART] = [1 + ($broken[APART][0] ?? 0), sprintf('%s: ends %s', $said, $ticked() ? 'ticked' : 'unticked')];
}
exit(verdict($cases, $broken, KNOWN));
