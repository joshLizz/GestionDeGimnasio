<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlanModel extends Model {
    protected $table = 'planes';
    public $timestamps = false;

    protected $fillable = [
        'nombre',
        'duracion_dias',
        'precio',
        'activo'
    ];

    protected $casts = [
        'id' => 'integer',
        'duracion_dias' => 'integer',
        'precio' => 'float',
        'activo' => 'boolean'
    ];
}
