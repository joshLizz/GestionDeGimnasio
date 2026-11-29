<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\PlanValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PlanValidatorTest extends TestCase
{
    private PlanValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new PlanValidator();
    }

    public function testAcceptsAValidPlan(): void
    {
        self::assertSame([], $this->validator->validate([
            'nombre' => 'Quincenal',
            'duracion_dias' => 15,
            'precio' => 14000,
        ]));
    }

    public function testAcceptsActiveFlag(): void
    {
        self::assertSame([], $this->validator->validate([
            'nombre' => 'Quincenal',
            'duracion_dias' => 15,
            'precio' => 14000.50,
            'activo' => false,
        ]));
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $plan = ['nombre' => 'Quincenal', 'duracion_dias' => 15, 'precio' => 14000];
        $plan[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($plan));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'short name' => ['nombre', 'Ab'],
            'zero days' => ['duracion_dias', 0],
            'too many days' => ['duracion_dias', 1000],
            'decimal days' => ['duracion_dias', 1.5],
            'negative price' => ['precio', -100],
            'text price' => ['precio', 'gratis'],
            'active as text' => ['activo', 'si'],
        ];
    }

    public function testCreateRequiresAllFields(): void
    {
        $errors = $this->validator->validate([]);

        self::assertSame(['nombre', 'duracion_dias', 'precio'], array_keys($errors));
    }

    public function testPartialUpdateNeedsAtLeastOneField(): void
    {
        self::assertArrayHasKey('body', $this->validator->validate([], true));
    }

    public function testPartialUpdateAcceptsSingleField(): void
    {
        self::assertSame([], $this->validator->validate(['precio' => 27000], true));
    }
}
