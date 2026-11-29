<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\PasswordValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PasswordValidatorTest extends TestCase
{
    private PasswordValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new PasswordValidator();
    }

    public function testAcceptsAStrongPassword(): void
    {
        self::assertTrue($this->validator->esValida('Gimnasio2026'));
    }

    #[DataProvider('weakPasswordProvider')]
    public function testRejectsWeakPasswords(mixed $password): void
    {
        self::assertFalse($this->validator->esValida($password));
    }

    public static function weakPasswordProvider(): array
    {
        return [
            'too short' => ['Gym26'],
            'no uppercase' => ['gimnasio2026'],
            'no lowercase' => ['GIMNASIO2026'],
            'no digit' => ['GimnasioCR'],
            'contains spaces' => ['Gimnasio 2026'],
            'not a string' => [12345678],
            'null' => [null],
        ];
    }

    public function testValidChangeHasNoErrors(): void
    {
        self::assertSame([], $this->validator->validateChange([
            'actual' => 'Gimnasio2026',
            'nueva' => 'NuevaClave2027',
        ]));
    }

    public function testCurrentPasswordIsRequired(): void
    {
        $errors = $this->validator->validateChange(['nueva' => 'NuevaClave2027']);

        self::assertArrayHasKey('actual', $errors);
    }

    public function testNewPasswordMustDifferFromCurrent(): void
    {
        $errors = $this->validator->validateChange([
            'actual' => 'Gimnasio2026',
            'nueva' => 'Gimnasio2026',
        ]);

        self::assertArrayHasKey('nueva', $errors);
    }
}
