<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\SocioValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class SocioValidatorTest extends TestCase
{
    private SocioValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new SocioValidator();
    }

    public function testAcceptsAValidMember(): void
    {
        self::assertSame([], $this->validator->validate($this->validMember()));
    }

    public function testAcceptsADimex(): void
    {
        $member = $this->validMember();
        $member['cedula'] = '155812345678';

        self::assertSame([], $this->validator->validate($member));
    }

    public function testPhoneIsOptional(): void
    {
        $member = $this->validMember();
        unset($member['telefono']);

        self::assertSame([], $this->validator->validate($member));
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $member = $this->validMember();
        $member[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($member));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'id without dashes' => ['cedula', '112340567'],
            'single word name' => ['nombre_completo', 'Carlos'],
            'name with digits' => ['nombre_completo', 'Carlos Mora 2'],
            'impossible date' => ['fecha_nacimiento', '2000-02-30'],
            'future birth date' => ['fecha_nacimiento', '2099-01-01'],
            'too young' => ['fecha_nacimiento', date('Y-m-d', strtotime('-10 years'))],
            'phone without dash' => ['telefono', '88112345'],
            'username with uppercase' => ['username', 'CMora'],
            'weak password' => ['password', 'clave'],
        ];
    }

    public function testPartialUpdateOnlyChecksSentFields(): void
    {
        self::assertSame([], $this->validator->validate(['telefono' => '8811-2345'], true));
    }

    public function testPartialUpdateRejectsInvalidSentField(): void
    {
        $errors = $this->validator->validate(['cedula' => 'abc'], true);

        self::assertSame(['cedula'], array_keys($errors));
    }

    private function validMember(): array
    {
        return [
            'cedula' => '1-1234-0567',
            'nombre_completo' => 'Carlos Mora Araya',
            'fecha_nacimiento' => '1995-04-12',
            'telefono' => '8811-2345',
            'username' => 'cmora',
            'password' => 'Gimnasio2026',
        ];
    }
}
