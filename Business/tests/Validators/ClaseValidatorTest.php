<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\ClaseValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ClaseValidatorTest extends TestCase
{
    private ClaseValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new ClaseValidator();
    }

    public function testAcceptsAValidClass(): void
    {
        self::assertSame([], $this->validator->validate($this->validClass()));
    }

    public function testRoomAndActiveAreOptional(): void
    {
        $class = $this->validClass();
        unset($class['sala'], $class['activa']);

        self::assertSame([], $this->validator->validate($class));
    }

    #[DataProvider('invalidFieldProvider')]
    public function testRejectsInvalidFields(string $field, mixed $value): void
    {
        $class = $this->validClass();
        $class[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($class));
    }

    public static function invalidFieldProvider(): array
    {
        return [
            'zero discipline' => ['disciplina_id', 0],
            'text trainer' => ['entrenador_id', 'diego'],
            'day eight' => ['dia_semana', 8],
            'bad start hour' => ['hora_inicio', '25:00'],
            'bad end format' => ['hora_fin', '7pm'],
            'zero capacity' => ['cupo_maximo', 0],
            'capacity over limit' => ['cupo_maximo', 150],
            'one letter room' => ['sala', 'A'],
            'active as text' => ['activa', 'si'],
        ];
    }

    #[DataProvider('invalidScheduleProvider')]
    public function testRejectsInvalidSchedules(string $start, string $end): void
    {
        $class = $this->validClass();
        $class['hora_inicio'] = $start;
        $class['hora_fin'] = $end;

        self::assertArrayHasKey('hora_fin', $this->validator->validate($class));
    }

    public static function invalidScheduleProvider(): array
    {
        return [
            'end before start' => ['18:00', '17:00'],
            'same time' => ['18:00', '18:00'],
            'before opening' => ['04:30', '05:30'],
            'after closing' => ['21:30', '22:30'],
            'too short' => ['18:00', '18:15'],
            'too long' => ['08:00', '12:00'],
        ];
    }

    public function testPartialUpdateAcceptsSingleField(): void
    {
        self::assertSame([], $this->validator->validate(['cupo_maximo' => 18], true));
    }

    public function testPartialUpdateNeedsAtLeastOneField(): void
    {
        self::assertArrayHasKey('body', $this->validator->validate([], true));
    }

    private function validClass(): array
    {
        return [
            'disciplina_id' => 1,
            'entrenador_id' => 2,
            'dia_semana' => 3,
            'hora_inicio' => '18:00',
            'hora_fin' => '19:00',
            'cupo_maximo' => 15,
            'sala' => 'Sala 1',
            'activa' => true,
        ];
    }
}
