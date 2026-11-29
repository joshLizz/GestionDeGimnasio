<?php
declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\RutinaValidator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class RutinaValidatorTest extends TestCase
{
    private RutinaValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new RutinaValidator();
    }

    public function testAcceptsAValidRoutine(): void
    {
        self::assertSame([], $this->validator->validate($this->validRoutine()));
    }

    public function testEndDateAndGoalAreOptional(): void
    {
        $routine = $this->validRoutine();
        unset($routine['fecha_fin'], $routine['objetivo']);

        self::assertSame([], $this->validator->validate($routine));
    }

    #[DataProvider('invalidHeaderProvider')]
    public function testRejectsInvalidHeaderFields(string $field, mixed $value): void
    {
        $routine = $this->validRoutine();
        $routine[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validate($routine));
    }

    public static function invalidHeaderProvider(): array
    {
        return [
            'zero member' => ['socio_id', 0],
            'text trainer' => ['entrenador_id', 'laura'],
            'short name' => ['nombre', 'AB'],
            'bad start date' => ['fecha_inicio', '2026-13-01'],
            'end before start' => ['fecha_fin', '2026-11-01'],
            'longer than six months' => ['fecha_fin', '2027-12-01'],
        ];
    }

    public function testCreateRequiresExercises(): void
    {
        $routine = $this->validRoutine();
        unset($routine['ejercicios']);

        self::assertArrayHasKey('ejercicios', $this->validator->validate($routine));
    }

    public function testReportsExerciseErrorsByRow(): void
    {
        $routine = $this->validRoutine();
        $routine['ejercicios'][1]['series'] = 0;
        $routine['ejercicios'][1]['peso_kg'] = -5;

        $errors = $this->validator->validate($routine);

        self::assertSame(['series', 'peso_kg'], array_keys($errors['ejercicios'][1]));
        self::assertArrayNotHasKey(0, $errors['ejercicios']);
    }

    public function testRejectsSameExerciseTwiceOnTheSameDay(): void
    {
        $routine = $this->validRoutine();
        $routine['ejercicios'][1]['ejercicio_id'] = 1;
        $routine['ejercicios'][1]['dia_semana'] = 1;

        $errors = $this->validator->validate($routine);

        self::assertArrayHasKey('ejercicio_id', $errors['ejercicios'][1]);
    }

    public function testRejectsEmptyExerciseList(): void
    {
        self::assertNotSame([], $this->validator->validateEjercicios([]));
    }

    public function testPartialUpdateAcceptsOnlyName(): void
    {
        self::assertSame([], $this->validator->validate(['nombre' => 'Fuerza fase 2'], true));
    }

    private function validRoutine(): array
    {
        return [
            'socio_id' => 1,
            'entrenador_id' => 1,
            'nombre' => 'Fuerza inicial',
            'objetivo' => 'Ganar fuerza en tren inferior',
            'fecha_inicio' => '2026-12-01',
            'fecha_fin' => '2027-01-31',
            'ejercicios' => [
                ['ejercicio_id' => 1, 'dia_semana' => 1, 'series' => 4, 'repeticiones' => 10, 'peso_kg' => 40],
                ['ejercicio_id' => 2, 'dia_semana' => 3, 'series' => 3, 'repeticiones' => 12, 'notas' => 'Controlar la bajada'],
            ],
        ];
    }
}
