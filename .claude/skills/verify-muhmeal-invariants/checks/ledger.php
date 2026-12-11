<?php

declare(strict_types=1);

require __DIR__.'/bootstrap.php';

use App\Domain\Identity\User;
use App\Infrastructure\Security\SecurityUser;
use App\Kernel;
use Doctrine\ORM\EntityManagerInterface;
use Random\Engine\Xoshiro256StarStar;
use Random\Randomizer;

const STOCK = 'the stock of every item is what the actions add up to';
const REFUSED = 'a refused action changes nothing';
const ALLOWED = 'an action the rules allow is accepted, and one they forbid is refused';
const SHOWN = 'what the screen gets back after an action is what is stored';
const SOUND = 'variants go one level deep, and household items stay out of recipes';
const GROCERIES = 'the open list holds the items and ticks it was given';
const PROMISES = [STOCK, REFUSED, ALLOWED, SHOWN, SOUND, GROCERIES];
const MOST = 999 * 12;

$seed = (int) (getenv('SEED') ?: 20261211);
$histories = (int) (getenv('HISTORIES') ?: 20);
$steps = 60;
$screens = ['/api/items', '/api/recipes', '/api/grocery-list', '/api/meals'];

$kernel = new Kernel('test', false);
$kernel->boot();
$services = $kernel->getContainer()->get('test.service_container');
$em = $services->get(EntityManagerInterface::class);
$database = $em->getConnection()->getNativeConnection();
$client = $services->get('test.client');
$client->disableReboot();

$ask = static function (string $method, string $url, ?array $body = null) use ($client, $em, $screens): array {
    $em->clear();
    $headers = ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'];
    $client->request($method, $url, server: 'GET' === $method ? $headers : [...$headers, 'HTTP_X_REFRESH' => json_encode($screens)], content: null === $body ? null : json_encode($body));
    $response = $client->getResponse();

    return [$response->getStatusCode(), json_decode((string) $response->getContent(), true)];
};

$tables = $database->query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'doctrine_migration_versions' ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN);
$stored = static fn (): array => array_merge(...array_map(static fn (string $table): array => $database->query("SELECT '$table ' || row_to_json(t)::text FROM \"$table\" t ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN), $tables));
$rows = static fn (string $sql): array => $database->query($sql)->fetchAll(PDO::FETCH_ASSOC);
$ulid = static fn (string $uuid): string => (string) Symfony\Component\Uid\Ulid::fromString($uuid);

$cases = array_fill_keys(PROMISES, 0);
$broken = [];
$actions = [];

for ($history = 1; $history <= $histories; ++$history) {
    $random = new Randomizer(new Xoshiro256StarStar($seed + $history));
    $oneIn = static fn (int $chances): bool => 0 === $random->getInt(0, $chances - 1);
    $pick = static fn (array $list): mixed => array_values($list)[$random->getInt(0, count($list) - 1)];
    $amount = static fn (): int => $oneIn(8) ? $random->getInt(MOST - 60, MOST) : $random->getInt(1, 48);

    $database->exec('TRUNCATE '.implode(', ', array_map(static fn (string $table): string => "\"$table\"", $tables)).' CASCADE');
    $em->clear();
    $user = User::join('formal', 'formal@muhmeal.test', 'Louis', new DateTimeImmutable());
    $em->persist($user);
    $em->flush();
    $client->loginUser(SecurityUser::fromUser($user));

    /** @var array<string, array{stock: int, household: bool, main: ?string}> $items */
    $items = [];
    /** @var array<string, array{lines: list<string>, output: ?string}> $recipes */
    $recipes = [];
    /** @var array<string, array<string, int>> $meals */
    $meals = [];
    /** @var array<string, bool>|null $list */
    $list = null;
    $names = 0;
    $past = [];

    for ($step = 1; $step <= $steps; ++$step) {
        $action = $oneIn(8) || count($items) < 4 ? 'add item' : $pick(['edit item', 'remove item', 'adjust', 'adjust', 'set stock', 'write recipe', 'write recipe', 'make', 'make', 'log meal', 'log meal', 'log meal', 'remove meal', 'remove meal', 'start list', 'start list', 'add to list', 'tick', 'tick', 'put away', 'put away', 'remove recipe']);
        $some = static function (int $most, bool $food = true) use (&$items, $random, $oneIn): array {
            $ids = array_keys(array_filter($items, static fn (array $item): bool => !$food || !$item['household'] || $oneIn(6)));

            return array_slice($random->shuffleArray($ids), 0, $random->getInt(1, $most));
        };
        $used = static fn (array $ids): array => array_combine($ids, array_map(static fn (): int => $amount(), $ids));
        $inRecipes = array_merge(...array_map(static fn (array $recipe): array => [...$recipe['lines'], ...array_filter([$recipe['output']])], array_values($recipes)), ...[[]]);
        $isFood = static fn (array $ids): bool => array_all($ids, static fn (string $id): bool => !$items[$id]['household']);
        $hasVariants = static fn (string $id): bool => array_any($items, static fn (array $item): bool => $item['main'] === $id);
        $itemBody = static function (?string $self) use (&$items, $oneIn, $pick, &$names): array {
            return ['name' => 'item '.++$names, 'location' => $pick(['fridge', 'pantry']), 'unit' => $pick(['piece', 'bag']), 'manual' => $oneIn(4), 'kind' => $oneIn(6) ? 'household' : 'ingredient', 'variantOf' => [] !== $items && $oneIn(3) ? $pick(array_keys($items)) : null];
        };
        $variantAllowed = static fn (?string $self, array $body): bool => (null === $body['variantOf'] || ($body['variantOf'] !== $self && null === $items[$body['variantOf']]['main'] && !$items[$body['variantOf']]['household'] && 'household' !== $body['kind'] && (null === $self || !$hasVariants($self))))
            && (null === $self || 'household' !== $body['kind'] || !$hasVariants($self));
        $next = ['items' => $items, 'recipes' => $recipes, 'meals' => $meals, 'list' => $list];
        $take = static function (array $used) use (&$next): void {
            foreach ($used as $id => $by) {
                $next['items'][$id]['stock'] = max(0, $next['items'][$id]['stock'] - $by);
            }
        };
        $give = static function (array $used) use (&$next): void {
            foreach ($used as $id => $by) {
                if (isset($next['items'][$id])) {
                    $next['items'][$id]['stock'] += $by;
                }
            }
        };
        $sent = static fn (string $key, array $used): array => array_map(static fn (string $id, int $by): array => [$key => $id, 'amount' => $by], array_keys($used), $used);
        $learn = null;

        switch ($action) {
            case 'add item':
                $body = [...$itemBody(null), 'stock' => $oneIn(3) ? 0 : $amount()];
                $call = ['POST', '/api/items', $body];
                $legal = $variantAllowed(null, $body);
                $learn = static function (array $data) use (&$next, $body): void { $next['items'][$data['id']] = ['stock' => $body['stock'], 'household' => 'household' === $body['kind'], 'main' => $body['variantOf']]; };
                break;
            case 'edit item':
                $id = $pick(array_keys($items));
                $body = $itemBody($id);
                $call = ['PUT', "/api/items/$id", $body];
                $legal = $variantAllowed($id, $body) && ('household' !== $body['kind'] || !in_array($id, $inRecipes, true));
                $next['items'][$id] = ['stock' => $items[$id]['stock'], 'household' => 'household' === $body['kind'], 'main' => $body['variantOf']];
                break;
            case 'remove item':
                $id = $pick(array_keys($items));
                $call = ['DELETE', "/api/items/$id", null];
                $legal = !in_array($id, $inRecipes, true);
                unset($next['items'][$id], $next['list'][$id]);
                $next['items'] = array_map(static fn (array $item): array => [...$item, 'main' => $item['main'] === $id ? null : $item['main']], $next['items']);
                $next['meals'] = array_map(static fn (array $lines): array => array_diff_key($lines, [$id => 0]), $next['meals']);
                break;
            case 'adjust':
                $id = $pick(array_keys($items));
                $by = $oneIn(2) ? $amount() : -$amount();
                $call = ['POST', "/api/items/$id/adjust", ['by' => $by]];
                $next['items'][$id]['stock'] = max(0, $items[$id]['stock'] + $by);
                $legal = $next['items'][$id]['stock'] <= MOST;
                break;
            case 'set stock':
                $id = $pick(array_keys($items));
                $to = $oneIn(6) ? $pick([-1, MOST + 1]) : $amount();
                $call = ['PUT', "/api/items/$id/stock", ['stock' => $to]];
                $next['items'][$id]['stock'] = $to;
                $legal = $to >= 0 && $to <= MOST;
                break;
            case 'write recipe':
                $ids = $some(4);
                $output = $oneIn(2) ? $pick(array_keys($items)) : null;
                $twice = $oneIn(12) && [] !== $ids;
                $lines = array_map(static fn (string $id): array => ['ingredientId' => $id, 'amount' => $oneIn(5) ? null : $random->getInt(1, 24), 'optional' => $oneIn(4)], $twice ? [...$ids, $ids[0]] : $ids);
                $rewritten = [] !== $recipes && $oneIn(3) ? $pick(array_keys($recipes)) : null;
                $call = [null === $rewritten ? 'POST' : 'PUT', '/api/recipes'.(null === $rewritten ? '' : "/$rewritten"), ['name' => 'recipe '.++$names, 'lines' => $lines, 'output' => null === $output ? null : ['ingredientId' => $output, 'yield' => $random->getInt(1, 24)]]];
                $legal = [] !== $ids && !$twice && $isFood([...$ids, ...array_filter([$output])]);
                $learn = static function (array $data) use (&$next, $ids, $output): void { $next['recipes'][$data['id']] = ['lines' => $ids, 'output' => $output]; };
                break;
            case 'remove recipe':
                if ([] === $recipes) {
                    continue 2;
                }
                $id = $pick(array_keys($recipes));
                $call = ['DELETE', "/api/recipes/$id", null];
                $legal = true;
                unset($next['recipes'][$id]);
                break;
            case 'make':
                if ([] === $recipes) {
                    continue 2;
                }
                $id = $pick(array_keys($recipes));
                $taken = $used($oneIn(2) ? $some(3) : $recipes[$id]['lines']);
                $made = $amount();
                $call = ['POST', "/api/recipes/$id/make", ['made' => $made, 'used' => $sent('ingredientId', $taken)]];
                $output = $recipes[$id]['output'];
                $legal = null !== $output && $isFood(array_keys($taken));
                if ($legal) {
                    $take($taken);
                    $give([$output => $made]);
                    $legal = $next['items'][$output]['stock'] <= MOST;
                }
                break;
            case 'log meal':
                $taken = $used($some(3));
                $twice = $oneIn(10) && [] !== $taken;
                $lines = $sent('ingredientId', $taken);
                $call = ['POST', '/api/meals', ['type' => 'dinner', 'eatenOn' => '2026-12-11', 'title' => 'Dinner', 'eaterIds' => [(string) $user->id()], 'used' => $twice ? [...$lines, $lines[0]] : $lines]];
                $legal = !$twice && $isFood(array_keys($taken));
                $take($taken);
                $learn = static function (array $data) use (&$next, $taken): void { $next['meals'][$data['id']] = $taken; };
                break;
            case 'remove meal':
                if ([] === $meals) {
                    continue 2;
                }
                $id = $pick(array_keys($meals));
                $back = !$oneIn(3);
                $call = ['DELETE', "/api/meals/$id".($back ? '?giveBack=1' : ''), null];
                if ($back) {
                    $give($meals[$id]);
                }
                $legal = array_all($next['items'], static fn (array $item): bool => $item['stock'] <= MOST);
                unset($next['meals'][$id]);
                break;
            case 'start list':
                $ids = $some(4, false);
                $call = ['POST', '/api/grocery-list', ['itemIds' => $ids]];
                $legal = null === $list;
                $next['list'] = array_fill_keys($ids, false);
                break;
            case 'add to list':
                $id = $pick(array_keys($items));
                $call = ['POST', '/api/grocery-list/items', ['itemId' => $id]];
                $legal = null !== $list;
                $next['list'] = ($list ?? []) + [$id => false];
                break;
            case 'tick':
                if (null === $list || [] === $list) {
                    continue 2;
                }
                $id = $pick(array_keys($list));
                $ticked = $oneIn(2);
                $entry = array_column($ask('GET', '/api/grocery-list')[1]['items'], 'id', 'itemId')[$id];
                $call = ['PUT', "/api/grocery-list/items/$entry/ticked", ['ticked' => $ticked]];
                $legal = true;
                $next['list'][$id] = $ticked;
                break;
            case 'put away':
                $taken = $oneIn(5) ? [] : $used($some(4, false));
                $twice = $oneIn(3) && [] !== $taken;
                $lines = $sent('itemId', $taken);
                $call = ['POST', '/api/grocery-list/put-away', ['bought' => $twice ? [...$lines, $lines[0]] : $lines]];
                $give($taken);
                $legal = null !== $list && !$twice && array_all($next['items'], static fn (array $item): bool => $item['stock'] <= MOST);
                $next['list'] = null;
                break;
        }

        $before = $stored();
        [$status, $answer] = $ask(...$call);
        $after = $stored();
        $accepted = $status < 300;
        $past[] = sprintf('%s %s %s -> %d', $call[0], $call[1], json_encode($call[2]), $status);
        $actions[$action][(int) $accepted] = ($actions[$action][(int) $accepted] ?? 0) + 1;

        $wentWrong = false;
        $tell = static function (string $promise, bool $kept, string $detail) use (&$cases, &$broken, &$past, &$wentWrong, $history, $seed): void {
            ++$cases[$promise];
            if (!$kept) {
                $wentWrong = true;
                $broken[$promise] ??= [0, sprintf("history %d of seed %d: %s\n           after: %s", $history, $seed, $detail, implode("\n                  ", array_slice($past, -4)))];
                ++$broken[$promise][0];
            }
        };

        $tell(ALLOWED, $accepted === $legal && $status < 500, sprintf('"%s" should be %s, and answers %d: %s', $action, $legal ? 'accepted' : 'refused', $status, mb_strimwidth(json_encode($answer), 0, 200, '…')));
        if (!$accepted) {
            $tell(REFUSED, $before === $after, sprintf('"%s" was refused, yet this changed: %s', $action, implode(' / ', array_slice(array_merge(array_diff($before, $after), array_diff($after, $before)), 0, 2))));
            if ($wentWrong) {
                break;
            }
            continue;
        }
        $tell(SOUND, 0 === (int) $database->query("SELECT count(*) FROM item v JOIN item m ON m.id = v.variant_of_id WHERE m.variant_of_id IS NOT NULL OR m.kind = 'household' OR v.kind = 'household'")->fetchColumn()
            && 0 === (int) $database->query("SELECT count(*) FROM item i WHERE kind = 'household' AND (EXISTS (SELECT 1 FROM recipe r WHERE r.output_id = i.id) OR EXISTS (SELECT 1 FROM recipe_line l WHERE l.ingredient_id = i.id))")->fetchColumn(), "\"$action\" broke it");

        if (!$legal) {
            break;
        }
        if (null !== $learn) {
            $learn($answer['data']);
        }
        ['items' => $items, 'recipes' => $recipes, 'meals' => $meals, 'list' => $list] = $next;

        $stocks = array_column(array_map(static fn (array $row): array => [...$row, 'id' => $ulid($row['id'])], $rows('SELECT id, stock_twelfths FROM item')), 'stock_twelfths', 'id');
        $wanted = array_map(static fn (array $item): int => $item['stock'], $items);
        ksort($stocks);
        ksort($wanted);
        $tell(STOCK, $stocks === $wanted && array_all($stocks, static fn (int $stock): bool => $stock >= 0 && $stock <= MOST), sprintf('"%s" leaves %s where %s is right', $action, json_encode(array_diff_assoc($stocks, $wanted)), json_encode(array_diff_assoc($wanted, $stocks))));

        $listed = null;
        foreach ($rows('SELECT i.item_id, i.ticked FROM grocery_list g LEFT JOIN grocery_item i ON i.list_id = g.id') as $row) {
            $listed ??= [];
            if (null !== $row['item_id']) {
                $listed[$ulid($row['item_id'])] = $row['ticked'];
            }
        }
        $wantedList = $list;
        null !== $listed && ksort($listed);
        null !== $wantedList && ksort($wantedList);
        $tell(GROCERIES, $listed === $wantedList, sprintf('"%s" leaves %s where %s is right', $action, json_encode($listed), json_encode($wantedList)));

        foreach ($screens as $screen) {
            $tell(SHOWN, ($answer['refreshed'][$screen] ?? null) === ($fresh = $ask('GET', $screen)[1]), sprintf('after "%s", %s came back as %s, but it is %s', $action, $screen, mb_strimwidth(json_encode($answer['refreshed'][$screen] ?? null), 0, 300, '…'), mb_strimwidth(json_encode($fresh), 0, 300, '…')));
        }
        if ($wentWrong) {
            break;
        }
    }
}

printf("seed %d, %d histories of %d actions\n", $seed, $histories, $steps);
if (false !== getenv('ACTIONS')) {
    foreach ($actions as $action => $counts) {
        printf("      %s: %d accepted, %d refused\n", $action, $counts[1] ?? 0, $counts[0] ?? 0);
    }
}
exit(verdict($cases, $broken, []));
