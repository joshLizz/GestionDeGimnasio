<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DisciplinaModel extends Model {
    protected $table = 'disciplinas';
    public $timestamps = false;

    protected $fillable = [
        'nombre'
    ];

    protected $casts = [
        'id' => 'integer'
    ];
}
