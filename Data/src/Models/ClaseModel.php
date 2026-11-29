<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClaseModel extends Model {
    protected $table = 'clases';
    public $timestamps = false;

    protected $fillable = [
        'disciplina_id',
        'entrenador_id',
        'dia_semana',
        'hora_inicio',
        'hora_fin',
        'cupo_maximo',
        'sala',
        'activa'
    ];

    protected $casts = [
        'id' => 'integer',
        'disciplina_id' => 'integer',
        'entrenador_id' => 'integer',
        'dia_semana' => 'integer',
        'cupo_maximo' => 'integer',
        'activa' => 'boolean'
    ];
}
