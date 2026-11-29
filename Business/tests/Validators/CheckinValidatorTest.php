<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\CheckinValidator;
use PHPUnit\Framework\TestCase;

final class CheckinValidatorTest extends TestCase
{
    private CheckinValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new CheckinValidator();
    }

    public function testAcceptsCedula(): void
    {
        self::assertSame([], $this->validator->validate(['cedula' => '1-1234-0567']));
    }

    public function testAcceptsMemberId(): void
    {
        self::assertSame([], $this->validator->validate(['socio_id' => 4]));
    }

    public function testRejectsMalformedCedula(): void
    {
        self::assertArrayHasKey('cedula', $this->validator->validate(['cedula' => '112340567']));
    }

    public function testRequiresCedulaOrMemberId(): void
    {
        self::assertArrayHasKey('socio_id', $this->validator->validate([]));
    }

    public function testEmptyCedulaFallsBackToMemberId(): void
    {
        self::assertSame([], $this->validator->validate(['cedula' => '', 'socio_id' => 4]));
    }
}
