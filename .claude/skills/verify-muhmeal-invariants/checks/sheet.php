<?php

declare(strict_types=1);

require __DIR__.'/bootstrap.php';

use App\Domain\Cooking\Meal;
use App\Domain\Cooking\MealType;
use App\Domain\Cooking\Portion;
use App\Domain\Identity\User;
use App\Domain\Shared\Exception\DomainException;
use App\Domain\Stock\Item;
use App\Domain\Stock\Kind;
use App\Domain\Stock\Location;
use App\Domain\Stock\Quantity;
use App\Domain\Stock\Unit;

const TAKES = 'the sheet of a makeable recipe takes what the app counted on';
const SHORT = 'no line of it starts short';
const ACCEPTED = 'the app accepts it as it was filled in';
const KNOWN = [ACCEPTED => 'M3'];

$now = new DateTimeImmutable('2026-12-11');
$user = User::join('formal', 'formal@muhmeal.test', 'Louis', $now);
$cases = array_fill_keys([TAKES, SHORT, ACCEPTED], 0);
$broken = [];

foreach (json_decode(file_get_contents('php://stdin'), true, flags: JSON_THROW_ON_ERROR) as $sheet) {
    $items = [];
    $taken = [];
    $portions = [];
    foreach ($sheet['used'] as ['ingredientId' => $id, 'amount' => $amount]) {
        $items[$id] ??= Item::add('item', Kind::Ingredient, Location::Pantry, Unit::Piece, false, null, $now);
        $taken[$id] = ($taken[$id] ?? 0) + $amount;
        $portions[] = new Portion($items[$id], Quantity::ofTwelfths($amount));
    }
    $refusal = null;
    try {
        Meal::log($now, MealType::Dinner, 'dish', [$user], $portions, $user, $now);
    } catch (DomainException $exception) {
        $refusal = $exception::class;
    }
    ksort($taken);
    ksort($sheet['planned']);
    foreach ([
        TAKES => [$taken === $sheet['planned'], ''],
        SHORT => [!$sheet['short'], ''],
        ACCEPTED => [null === $refusal, ': refused, '.basename(str_replace('\\', '/', $refusal ?? ''))],
    ] as $promise => [$kept, $why]) {
        ++$cases[$promise];
        if (!$kept) {
            $broken[$promise] ??= [0, $sheet['text'].$why];
            ++$broken[$promise][0];
            if (strlen($sheet['text'].$why) < strlen($broken[$promise][1])) {
                $broken[$promise][1] = $sheet['text'].$why;
            }
        }
    }
}
exit(verdict($cases, $broken, KNOWN));
