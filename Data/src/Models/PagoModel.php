<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PagoModel extends Model {
    protected $table = 'pagos';
    public $timestamps = false;

    protected $fillable = [
        'membresia_id',
        'monto',
        'fecha_pago',
        'metodo'
    ];

    protected $casts = [
        'id' => 'integer',
        'membresia_id' => 'integer',
        'monto' => 'float'
    ];
}
