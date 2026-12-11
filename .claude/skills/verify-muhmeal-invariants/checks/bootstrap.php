<?php

declare(strict_types=1);

use Symfony\Component\Dotenv\Dotenv;

const ROOT = __DIR__.'/../../../..';

require ROOT.'/vendor/autoload.php';

$_SERVER['APP_ENV'] = $_ENV['APP_ENV'] = 'test';
$_SERVER['APP_DEBUG'] = $_ENV['APP_DEBUG'] = '0';
(new Dotenv())->bootEnv(ROOT.'/.env');

/**
 * @param array<string, array{int, string}> $broken
 * @param array<string, string>             $known
 * @param array<string, int>                $cases
 */
function verdict(array $cases, array $broken, array $known): int
{
    $failures = 0;
    foreach ($cases as $promise => $count) {
        $bug = $known[$promise] ?? null;
        $asExpected = isset($broken[$promise]) === (null !== $bug) && $count > 0;
        $failures += $asExpected ? 0 : 1;
        printf("%-5s %s%s\n", $asExpected ? (null === $bug ? 'ok' : 'KNOWN') : 'FAIL', $promise, match (true) {
            0 === $count => ': no generated case reached it, so it proves nothing',
            isset($broken[$promise]) => sprintf(": wrong in %d of %d cases%s\n      e.g. %s", $broken[$promise][0], $count, null === $bug ? '' : ', known bug '.$bug, $broken[$promise][1]),
            null !== $bug => sprintf(': right in every case now. Is bug %s fixed? Then take it off the known list of this check.', $bug),
            default => sprintf(' (%d cases)', $count),
        });
    }

    return 0 === $failures ? 0 : 1;
}
