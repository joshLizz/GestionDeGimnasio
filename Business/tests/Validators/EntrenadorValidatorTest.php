<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\EntrenadorValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class EntrenadorValidatorTest extends TestCase
{
    private EntrenadorValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new EntrenadorValidator();
    }

    public function testAcceptsAValidTrainer(): void
    {
        self::assertSame([], $this->validator->validate($this->validTrainer()));
    }

    public function testCertificationAndPhoneAreOptional(): void
    {
        $trainer = $this->validTrainer();
        unset($trainer['certificacion'], $trainer['telefono']);

        self::assertSame([], $this->validator->validate($trainer));
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $trainer = $this->validTrainer();
        $trainer[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($trainer));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'single word name' => ['nombre_completo', 'Laura'],
            'zero discipline' => ['disciplina_id', 0],
            'short certification' => ['certificacion', 'AB'],
            'bad phone' => ['telefono', '1234'],
            'username with spaces' => ['username', 'laura v'],
            'weak password' => ['password', '12345678'],
        ];
    }

    public function testPartialUpdateOnlyChecksSentFields(): void
    {
        self::assertSame([], $this->validator->validate(['telefono' => '8701-1234'], true));
    }

    private function validTrainer(): array
    {
        return [
            'nombre_completo' => 'Laura Vargas Solís',
            'disciplina_id' => 2,
            'certificacion' => 'Instructora de yoga certificada',
            'telefono' => '8701-1234',
            'username' => 'lvargas',
            'password' => 'Gimnasio2026',
        ];
    }
}
