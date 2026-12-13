<?php
declare(strict_types=1);

namespace SchoolManagement\Database;

use InvalidArgumentException;
use PDO;
use PDOException;
use RuntimeException;

function connect(): PDO
{
    $fileSettings = readProjectDatabaseSettings();
    $setting = static function (string $name, string $default) use ($fileSettings): string {
        $environmentValue = getenv($name);
        if ($environmentValue !== false) {
            return $environmentValue;
        }

        return $fileSettings[$name] ?? $default;
    };

    $host = $setting('DB_HOST', '127.0.0.1');
    $port = filter_var(
        $setting('DB_PORT', '3306'),
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1, 'max_range' => 65535]]
    );
    $username = $setting('DB_USER', 'root');
    $password = $setting('DB_PASS', '');
    $database = $setting('DB_NAME', 'school_management');

    if ($host === '' || $username === '' || $database === '') {
        throw new InvalidArgumentException('DB_HOST, DB_USER, and DB_NAME must not be empty.');
    }

    if ($port === false) {
        throw new InvalidArgumentException('DB_PORT must be an integer from 1 through 65535.');
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $host,
        $port,
        $database
    );

    try {
        return new PDO($dsn, $username, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $error) {
        throw new RuntimeException(
            'Unable to connect to MySQL. Check that XAMPP MySQL is running and the DB_* settings are correct.',
            0,
            $error
        );
    }
}

/**
 * @return array<string, string>
 */
function readProjectDatabaseSettings(): array
{
    $envPath = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . '.env';
    if (!is_file($envPath)) {
        return [];
    }

    if (!is_readable($envPath)) {
        throw new RuntimeException('The project .env file is not readable.');
    }

    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        throw new RuntimeException('Unable to read the project .env file.');
    }

    $allowedKeys = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASS', 'DB_NAME'];
    $settings = [];

    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') {
            continue;
        }

        $separator = strpos($line, '=');
        if ($separator === false) {
            continue;
        }

        $key = trim(substr($line, 0, $separator));
        if (!in_array($key, $allowedKeys, true)) {
            continue;
        }

        $value = trim(substr($line, $separator + 1));
        if (strlen($value) >= 2) {
            $quote = $value[0];
            if (($quote === '"' || $quote === "'") && substr($value, -1) === $quote) {
                $value = substr($value, 1, -1);
            }
        }

        $settings[$key] = $value;
    }

    return $settings;
}
