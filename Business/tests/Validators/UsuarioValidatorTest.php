<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\UsuarioValidator;
use PHPUnit\Framework\TestCase;

final class UsuarioValidatorTest extends TestCase
{
    private UsuarioValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new UsuarioValidator();
    }

    public function testAcceptsAValidAdmin(): void
    {
        self::assertSame([], $this->validator->validate([
            'username' => 'recepcion',
            'password' => 'Recepcion2026',
            'nombre_completo' => 'Andrea Solano Mora',
        ]));
    }

    public function testRejectsEmptyAdmin(): void
    {
        $errors = $this->validator->validate([]);

        self::assertSame(['username', 'nombre_completo', 'password'], array_keys($errors));
    }

    public function testStatusMustBeBoolean(): void
    {
        self::assertSame([], $this->validator->validateEstado(['activo' => false]));
        self::assertArrayHasKey('activo', $this->validator->validateEstado(['activo' => 'no']));
        self::assertArrayHasKey('activo', $this->validator->validateEstado([]));
    }

    public function testResetRequiresStrongPassword(): void
    {
        self::assertSame([], $this->validator->validateReset(['password' => 'Temporal2026']));
        self::assertArrayHasKey('password', $this->validator->validateReset(['password' => 'temporal']));
    }
}
