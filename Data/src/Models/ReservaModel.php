<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReservaModel extends Model {
    protected $table = 'reservas';
    public $timestamps = false;

    protected $fillable = [
        'socio_id',
        'clase_id',
        'fecha_clase',
        'estado'
    ];

    protected $casts = [
        'id' => 'integer',
        'socio_id' => 'integer',
        'clase_id' => 'integer'
    ];
}
