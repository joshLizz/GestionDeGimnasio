<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\MembresiaValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class MembresiaValidatorTest extends TestCase
{
    private MembresiaValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new MembresiaValidator();
    }

    #[DataProvider('validMethodProvider')]
    public function testAcceptsEachPaymentMethod(string $metodo): void
    {
        self::assertSame([], $this->validator->validate([
            'socio_id' => 1,
            'plan_id' => 2,
            'metodo' => $metodo,
        ]));
    }

    public static function validMethodProvider(): array
    {
        return [['Efectivo'], ['Tarjeta'], ['Sinpe']];
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $data = ['socio_id' => 1, 'plan_id' => 2, 'metodo' => 'Sinpe'];
        $data[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($data));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'zero member' => ['socio_id', 0],
            'text member' => ['socio_id', 'uno'],
            'negative plan' => ['plan_id', -3],
            'unknown method' => ['metodo', 'Cheque'],
            'lowercase method' => ['metodo', 'sinpe'],
        ];
    }

    public function testRenewalOnlyNeedsMethod(): void
    {
        self::assertSame([], $this->validator->validateMetodo(['metodo' => 'Tarjeta']));
        self::assertArrayHasKey('metodo', $this->validator->validateMetodo([]));
    }
}
