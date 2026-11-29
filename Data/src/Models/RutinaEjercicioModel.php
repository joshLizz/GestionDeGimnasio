<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RutinaEjercicioModel extends Model {
    protected $table = 'rutina_ejercicios';
    public $timestamps = false;

    protected $fillable = [
        'rutina_id',
        'ejercicio_id',
        'dia_semana',
        'series',
        'repeticiones',
        'peso_kg',
        'orden',
        'notas'
    ];

    protected $casts = [
        'id' => 'integer',
        'rutina_id' => 'integer',
        'ejercicio_id' => 'integer',
        'dia_semana' => 'integer',
        'series' => 'integer',
        'repeticiones' => 'integer',
        'peso_kg' => 'float',
        'orden' => 'integer'
    ];
}
