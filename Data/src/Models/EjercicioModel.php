<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EjercicioModel extends Model {
    protected $table = 'ejercicios';
    public $timestamps = false;

    protected $fillable = [
        'nombre',
        'grupo_muscular',
        'descripcion'
    ];

    protected $casts = [
        'id' => 'integer'
    ];
}
