<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RutinaModel extends Model {
    protected $table = 'rutinas';
    public $timestamps = false;

    protected $fillable = [
        'socio_id',
        'entrenador_id',
        'nombre',
        'objetivo',
        'fecha_inicio',
        'fecha_fin',
        'estado'
    ];

    protected $casts = [
        'id' => 'integer',
        'socio_id' => 'integer',
        'entrenador_id' => 'integer',
        'total_ejercicios' => 'integer'
    ];

    public function ejercicios() {
        return $this->hasMany(RutinaEjercicioModel::class, 'rutina_id');
    }
}
