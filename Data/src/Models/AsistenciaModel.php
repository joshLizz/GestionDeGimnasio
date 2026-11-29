<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AsistenciaModel extends Model {
    protected $table = 'asistencias';
    public $timestamps = false;

    protected $fillable = [
        'socio_id',
        'fecha_hora_entrada'
    ];

    protected $casts = [
        'id' => 'integer',
        'socio_id' => 'integer'
    ];
}
