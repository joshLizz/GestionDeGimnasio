<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\ReservaValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ReservaValidatorTest extends TestCase
{
    private ReservaValidator $validator;
    private \DateTimeImmutable $today;

    protected function setUp(): void
    {
        $this->validator = new ReservaValidator();
        $this->today = new \DateTimeImmutable('2026-11-28');
    }

    #[DataProvider('validDateProvider')]
    public function testAcceptsDatesInsideTheWindow(string $date): void
    {
        self::assertSame([], $this->validator->validate($this->booking($date), $this->today));
    }

    public static function validDateProvider(): array
    {
        return [
            'today' => ['2026-11-28'],
            'next week' => ['2026-12-05'],
            'last allowed day' => ['2026-12-12'],
        ];
    }

    #[DataProvider('invalidDateProvider')]
    public function testRejectsDatesOutsideTheWindow(string $date): void
    {
        self::assertArrayHasKey('fecha_clase', $this->validator->validate($this->booking($date), $this->today));
    }

    public static function invalidDateProvider(): array
    {
        return [
            'yesterday' => ['2026-11-27'],
            'too far ahead' => ['2026-12-13'],
            'impossible date' => ['2026-02-30'],
            'wrong format' => ['28/11/2026'],
        ];
    }

    public function testRequiresMemberAndClass(): void
    {
        $errors = $this->validator->validate(['fecha_clase' => '2026-11-30'], $this->today);

        self::assertSame(['socio_id', 'clase_id'], array_keys($errors));
    }

    private function booking(string $date): array
    {
        return ['socio_id' => 1, 'clase_id' => 5, 'fecha_clase' => $date];
    }
}
