<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MembresiaModel extends Model {
    protected $table = 'membresias';
    public $timestamps = false;

    protected $fillable = [
        'socio_id',
        'plan_id',
        'fecha_inicio',
        'fecha_fin',
        'estado'
    ];

    protected $casts = [
        'id' => 'integer',
        'socio_id' => 'integer',
        'plan_id' => 'integer',
        'precio' => 'float',
        'total_pagado' => 'float',
        'dias_restantes' => 'integer'
    ];
}
