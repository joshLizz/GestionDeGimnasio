<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EntrenadorModel extends Model {
    protected $table = 'entrenadores';
    public $timestamps = false;

    protected $fillable = [
        'usuario_id',
        'disciplina_id',
        'nombre_completo',
        'certificacion',
        'telefono'
    ];

    protected $casts = [
        'id' => 'integer',
        'usuario_id' => 'integer',
        'disciplina_id' => 'integer',
        'activo' => 'boolean'
    ];
}
