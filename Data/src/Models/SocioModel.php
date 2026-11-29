<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SocioModel extends Model {
    protected $table = 'socios';
    public $timestamps = false;

    protected $fillable = [
        'usuario_id',
        'cedula',
        'nombre_completo',
        'fecha_nacimiento',
        'telefono',
        'foto',
        'fecha_registro'
    ];

    protected $casts = [
        'id' => 'integer',
        'usuario_id' => 'integer',
        'activo' => 'boolean'
    ];

    public function usuario() {
        return $this->belongsTo(User::class, 'usuario_id');
    }
}
