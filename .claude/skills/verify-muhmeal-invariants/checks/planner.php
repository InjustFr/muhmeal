<?php

declare(strict_types=1);

require __DIR__.'/bootstrap.php';

use App\Application\Cooking\RecipeView;
use App\Domain\Cooking\Need;
use App\Domain\Cooking\Plan;
use App\Domain\Cooking\Planner;
use App\Domain\Cooking\Portion;
use App\Domain\Cooking\Recipe;
use App\Domain\Cooking\RecipeLine;
use App\Domain\Stock\Item;
use App\Domain\Stock\Kind;
use App\Domain\Stock\Location;
use App\Domain\Stock\Quantity;
use App\Domain\Stock\Unit;
use Random\Engine\Xoshiro256StarStar;
use Random\Randomizer;

const COOKABLE = 'a recipe shown as makeable has enough of everything in stock';
const FULL = 'with a full pantry every recipe is makeable';
const PLAIN = 'making the preps it lists, first one first, gets a plain recipe to makeable';
const PREPS = 'making the preps it lists gets any recipe to makeable';
const OPTIONAL_PLAIN = 'an optional ingredient never keeps a recipe without variants or preps from being makeable';
const OPTIONAL = 'an optional ingredient never keeps any recipe from being makeable';
const QUICK = 'a plan is found in under a second';
const PROMISES = [COOKABLE, FULL, PLAIN, PREPS, OPTIONAL_PLAIN, OPTIONAL, QUICK];

const KNOWN = [OPTIONAL => 'M1', PREPS => 'M2'];

$seed = (int) (getenv('SEED') ?: 20261211);
$kitchens = (int) (getenv('KITCHENS') ?: 60000);
$random = new Randomizer(new Xoshiro256StarStar($seed));
$now = new DateTimeImmutable('2026-12-11');
$oneIn = static fn (int $chances): bool => 0 === $random->getInt(0, $chances - 1);
$quantity = Quantity::ofTwelfths(...);

$newItem = static function (string $name, Unit $unit, bool $manual, int $stock) use ($now, $quantity): Item {
    $item = Item::add($name, Kind::Ingredient, Location::Pantry, $unit, $manual, null, $now);
    $item->setStock($quantity($stock));

    return $item;
};

$needs = static function (array $items, int $most, bool $measured, bool $plain) use ($random, $oneIn, $quantity): array {
    return array_map(
        static fn (Item $item): Need => new Need($item, !$measured && $oneIn(5) ? null : $quantity($random->getInt(1, 5)), !$plain && $oneIn(3)),
        array_slice($random->shuffleArray($items), 0, $random->getInt(1, $most)),
    );
};

$newKitchen = static function (int $size, bool $measured, bool $plain) use ($random, $oneIn, $newItem, $needs, $quantity, $now): array {
    $items = [];
    for ($i = 0; $i < 2 + $size; ++$i) {
        $items[] = $newItem(chr(97 + $i), !$measured && $oneIn(4) ? Unit::Bag : Unit::Piece, !$measured && $oneIn(6), $oneIn(3) ? 0 : $random->getInt(1, 8));
    }
    foreach ($items as $index => $item) {
        if (!$plain && $index > 0 && $oneIn(3) && null === $items[0]->variantOf() && 1 === count($item->family())) {
            $item->makeVariantOf($items[0]);
        }
    }
    $recipes = [];
    for ($i = $random->getInt(0, $size); $i > 0; --$i) {
        $output = $items[$random->getInt(0, count($items) - 1)];
        $recipes[] = Recipe::prep('make '.$output->name().' '.$i, $needs(array_filter($items, static fn (Item $item): bool => $item !== $output), 2, $measured, $plain), $output, $quantity($random->getInt(1, 5)), $now);
    }

    return [$items, $recipes, Recipe::meal('dish', $needs($items, 4, $measured, $plain), $now)];
};

$lineText = static fn (RecipeLine $line): string => sprintf('%s %s%s', $line->amount()?->twelfths() ?? 'some', $line->ingredient()->name(), $line->isOptional() ? ' (optional)' : '');
$recipeText = static fn (Recipe $recipe): string => ($recipe->isPrep() ? sprintf('a prep makes %d %s from ', $recipe->yieldAmount()->twelfths(), $recipe->output()->name()) : 'the dish takes ').implode(' + ', array_map($lineText, $recipe->lines()));
$kitchenText = static fn (array $items, array $preps, Recipe $dish): string => implode(', ', array_map(static fn (Item $item): string => sprintf(
    '%s=%d %s%s%s', $item->name(), $item->stock()->twelfths(), $item->unit()->value, $item->isManual() ? ' by hand' : '', null === $item->variantOf() ? '' : ' variant of '.$item->variantOf()->name(),
), $items)).'; '.implode('; ', array_map($recipeText, [...$preps, $dish]));

$cases = array_fill_keys(PROMISES, 0);
$broken = [];
$check = static function (string $promise, bool $kept, Closure $story) use (&$cases, &$broken): void {
    ++$cases[$promise];
    if (!$kept) {
        $told = $story();
        $broken[$promise] ??= [0, $told];
        ++$broken[$promise][0];
        if (strlen($told) < strlen($broken[$promise][1])) {
            $broken[$promise][1] = $told;
        }
    }
};

$isPlain = static fn (RecipeLine $line): bool => null !== $line->amount() && !$line->isOptional() && !$line->ingredient()->isManual() && 1 === count($line->ingredient()->family());

$deductions = static function (Recipe $recipe, Plan $plan, bool $optionalToo = true): array {
    $used = [];
    foreach ($recipe->lines() as $line) {
        $item = $plan->uses($line);
        if (null !== $item && ($optionalToo || !$line->isOptional()) && null !== $line->amount() && !$item->isManual() && $item->unit() === $line->ingredient()->unit()) {
            $used[(string) $item->id()] ??= [$item, 0];
            $used[(string) $item->id()][1] += $line->amount()->twelfths();
        }
    }

    return $used;
};

$sheets = [];
for ($i = 0; $i < $kitchens; ++$i) {
    $size = 1 + intdiv(4 * $i, $kitchens);
    [$items, $preps, $dish] = $newKitchen($size, 0 !== $i % 3, 1 === $i % 3);
    $planner = new Planner([...$preps, $dish]);
    $text = $kitchenText($items, $preps, $dish);
    $started = hrtime(true);
    $plan = $planner->plan($dish);
    $check(QUICK, hrtime(true) - $started < 1e9, static fn (): string => $text);

    if ($plan->isMakeable()) {
        $used = $deductions($dish, $plan);
        $enough = array_all($used, static fn (array $use): bool => $use[0]->stock()->twelfths() >= $use[1])
            && array_all($dish->lines(), static fn (RecipeLine $line): bool => $line->isOptional() || $plan->uses($line)?->stock()->twelfths() > 0);
        $check(COOKABLE, $enough, static fn (): string => $text);
        count($sheets) < 10000 && $sheets[] = ['text' => $text, 'view' => RecipeView::of($dish, $planner), 'planned' => array_map(static fn (array $use): int => $use[1], $used)];
    }

    $mandatory = array_values(array_filter($dish->lines(), static fn (RecipeLine $line): bool => !$line->isOptional()));
    if ([] !== $mandatory && count($mandatory) < count($dish->lines())) {
        $bare = $planner->plan(Recipe::meal('bare', array_map(static fn (RecipeLine $line): Need => new Need($line->ingredient(), $line->amount()), $mandatory), $now));
        if ($bare->isMakeable() || [] === $bare->missing) {
            $promise = [] === $preps && array_all($items, static fn (Item $item): bool => 1 === count($item->family())) ? OPTIONAL_PLAIN : OPTIONAL;
            $check($promise, $bare->isMakeable() ? $plan->isMakeable() : [] === $plan->missing, static fn (): string => $text.($bare->isMakeable() ? ': makeable' : ': ready after preps').' without its optional lines, but with them '.([] === $plan->missing ? 'it waits for a prep' : implode(', ', array_map($lineText, $plan->missing)).' is missing'));
        }
    }

    if ([] === $plan->missing && [] !== $plan->preps) {
        $walk = $plan;
        $made = [];
        $why = null;
        while (!$walk->isMakeable() && null === $why) {
            $first = $walk->preps[0] ?? null;
            $step = null === $first ? null : $planner->plan($first);
            $why = match (true) {
                [] !== $walk->missing => 'then '.implode(', ', array_map($lineText, $walk->missing)).' is missing',
                count($made) > 60 => 'and it never ends',
                null === $step => 'then it lists no prep and is still not makeable',
                !$step->isMakeable() => 'but the first prep, '.$recipeText($first).', cannot be made',
                default => null,
            };
            if (null === $why) {
                $first->make(array_map(static fn (array $use): Portion => new Portion($use[0], $quantity($use[1])), array_values($deductions($first, $step, false))), $first->yieldAmount());
                $made[] = $first->name();
                $walk = $planner->plan($dish);
            }
        }
        $outputs = array_map(static fn (Recipe $prep): string => $prep->output()->name(), $preps);
        $promise = $outputs === array_unique($outputs) && array_all([$dish, ...$preps], static fn (Recipe $recipe): bool => array_all($recipe->lines(), $isPlain)) ? PLAIN : PREPS;
        $check($promise, null === $why, static fn (): string => $text.': ready after preps; '.([] === $made ? '' : implode(', ', $made).' ').$why);
    }

    foreach ($items as $item) {
        $item->setStock($quantity(Quantity::MAX_TWELFTHS));
    }
    $check(FULL, $planner->plan($dish)->isMakeable(), static fn (): string => $text);
}

$file = getenv('SHEETS');
if (is_string($file)) {
    file_put_contents($file, json_encode($sheets, JSON_THROW_ON_ERROR));
}
printf("seed %d, %d kitchens\n", $seed, $kitchens);
exit(verdict($cases, $broken, KNOWN));
