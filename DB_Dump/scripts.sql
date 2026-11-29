-- Tablas del Sistema
SET NAMES 'utf8mb4';

USE gimnasio;

CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    rol_id INT NOT NULL,
    activo BOOLEAN DEFAULT 1,
    tkRef VARCHAR(255),
    FOREIGN KEY (rol_id) REFERENCES roles(id)
);

CREATE TABLE administradores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL UNIQUE,
    nombre_completo VARCHAR(150) NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE socios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL UNIQUE,
    cedula VARCHAR(20) NOT NULL UNIQUE,
    nombre_completo VARCHAR(150) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    telefono VARCHAR(20),
    foto MEDIUMTEXT,
    fecha_registro DATE NOT NULL DEFAULT (CURRENT_DATE),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE disciplinas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE entrenadores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL UNIQUE,
    disciplina_id INT NOT NULL,
    nombre_completo VARCHAR(150) NOT NULL,
    certificacion VARCHAR(150),
    telefono VARCHAR(20),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
);

CREATE TABLE planes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    duracion_dias INT NOT NULL,
    precio DECIMAL(10,2) NOT NULL,
    activo BOOLEAN DEFAULT 1,
    CHECK (duracion_dias > 0),
    CHECK (precio > 0)
);

CREATE TABLE membresias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    socio_id INT NOT NULL,
    plan_id INT NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    estado ENUM('Activa', 'Vencida', 'Cancelada') DEFAULT 'Activa',
    FOREIGN KEY (socio_id) REFERENCES socios(id),
    FOREIGN KEY (plan_id) REFERENCES planes(id),
    INDEX idx_membresias_socio_estado (socio_id, estado),
    CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE pagos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    membresia_id INT NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    fecha_pago DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metodo ENUM('Efectivo', 'Tarjeta', 'Sinpe') NOT NULL,
    FOREIGN KEY (membresia_id) REFERENCES membresias(id),
    INDEX idx_pagos_fecha (fecha_pago),
    CHECK (monto > 0)
);

CREATE TABLE clases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    disciplina_id INT NOT NULL,
    entrenador_id INT NOT NULL,
    dia_semana TINYINT NOT NULL, -- 1 = lunes ... 7 = domingo
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    cupo_maximo INT NOT NULL,
    sala VARCHAR(50),
    activa BOOLEAN DEFAULT 1,
    FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id),
    FOREIGN KEY (entrenador_id) REFERENCES entrenadores(id),
    CHECK (dia_semana BETWEEN 1 AND 7),
    CHECK (hora_fin > hora_inicio),
    CHECK (cupo_maximo > 0)
);

CREATE TABLE reservas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    socio_id INT NOT NULL,
    clase_id INT NOT NULL,
    fecha_clase DATE NOT NULL,
    estado ENUM('Reservada', 'Asistió', 'Cancelada') DEFAULT 'Reservada',
    FOREIGN KEY (socio_id) REFERENCES socios(id),
    FOREIGN KEY (clase_id) REFERENCES clases(id),
    UNIQUE KEY uk_reserva (socio_id, clase_id, fecha_clase),
    INDEX idx_reservas_clase_fecha (clase_id, fecha_clase)
);

CREATE TABLE asistencias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    socio_id INT NOT NULL,
    fecha_hora_entrada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (socio_id) REFERENCES socios(id),
    INDEX idx_asistencias_socio_fecha (socio_id, fecha_hora_entrada),
    INDEX idx_asistencias_fecha (fecha_hora_entrada)
);

CREATE TABLE ejercicios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    grupo_muscular VARCHAR(50) NOT NULL,
    descripcion TEXT
);

CREATE TABLE rutinas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    socio_id INT NOT NULL,
    entrenador_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    objetivo VARCHAR(150),
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE,
    estado ENUM('Activa', 'Finalizada') DEFAULT 'Activa',
    FOREIGN KEY (socio_id) REFERENCES socios(id),
    FOREIGN KEY (entrenador_id) REFERENCES entrenadores(id),
    CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio)
);

CREATE TABLE rutina_ejercicios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rutina_id INT NOT NULL,
    ejercicio_id INT NOT NULL,
    dia_semana TINYINT NOT NULL,
    series INT NOT NULL,
    repeticiones INT NOT NULL,
    peso_kg DECIMAL(6,2),
    orden INT NOT NULL DEFAULT 1,
    notas VARCHAR(255),
    FOREIGN KEY (rutina_id) REFERENCES rutinas(id) ON DELETE CASCADE,
    FOREIGN KEY (ejercicio_id) REFERENCES ejercicios(id),
    CHECK (dia_semana BETWEEN 1 AND 7),
    CHECK (series > 0),
    CHECK (repeticiones > 0),
    CHECK (peso_kg IS NULL OR peso_kg >= 0)
);

DELIMITER //

-- Procedimiento Almacenado: Crear membresía y registrar su pago
CREATE PROCEDURE sp_crear_membresia(
    IN p_socio_id INT,
    IN p_plan_id INT,
    IN p_metodo VARCHAR(20),
    OUT p_resultado VARCHAR(150)
)
proc: BEGIN
    DECLARE v_duracion INT;
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_activas INT;
    DECLARE v_usuario_activo BOOLEAN;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_resultado = 'Error: No fue posible registrar la membresía.';
    END;

    IF p_metodo NOT IN ('Efectivo', 'Tarjeta', 'Sinpe') THEN
        SET p_resultado = 'Error: Método de pago no válido.';
        LEAVE proc;
    END IF;

    SELECT duracion_dias, precio INTO v_duracion, v_precio
    FROM planes
    WHERE id = p_plan_id AND activo = 1;

    IF v_duracion IS NULL THEN
        SET p_resultado = 'Error: El plan no existe o no está activo.';
        LEAVE proc;
    END IF;

    START TRANSACTION;
    -- Bloquear al socio hace que dos solicitudes simultáneas (doble clic) se atiendan una tras otra
    SELECT u.activo INTO v_usuario_activo
    FROM socios s
    INNER JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.id = p_socio_id
    FOR UPDATE;

    IF v_usuario_activo IS NULL THEN
        ROLLBACK;
        SET p_resultado = 'Error: El socio no existe.';
        LEAVE proc;
    END IF;

    IF v_usuario_activo = 0 THEN
        ROLLBACK;
        SET p_resultado = 'Error: El usuario del socio está desactivado.';
        LEAVE proc;
    END IF;

    UPDATE membresias
    SET estado = 'Vencida'
    WHERE socio_id = p_socio_id AND estado = 'Activa' AND fecha_fin < CURDATE();

    SELECT COUNT(*) INTO v_activas
    FROM membresias
    WHERE socio_id = p_socio_id AND estado = 'Activa';

    IF v_activas > 0 THEN
        ROLLBACK;
        SET p_resultado = 'Error: El socio ya tiene una membresía activa.';
        LEAVE proc;
    END IF;

    -- La fecha de fin es inclusiva: un plan de 30 días que inicia hoy termina dentro de 29 días
    INSERT INTO membresias (socio_id, plan_id, fecha_inicio, fecha_fin, estado)
    VALUES (p_socio_id, p_plan_id, CURDATE(), DATE_ADD(CURDATE(), INTERVAL v_duracion - 1 DAY), 'Activa');

    INSERT INTO pagos (membresia_id, monto, fecha_pago, metodo)
    VALUES (LAST_INSERT_ID(), v_precio, NOW(), p_metodo);
    COMMIT;

    SET p_resultado = 'Membresía registrada exitosamente.';
END //

-- Procedimiento Almacenado: Renovar membresía y registrar su pago
CREATE PROCEDURE sp_renovar_membresia(
    IN p_membresia_id INT,
    IN p_metodo VARCHAR(20),
    OUT p_resultado VARCHAR(150)
)
proc: BEGIN
    DECLARE v_socio_id INT;
    DECLARE v_plan_id INT;
    DECLARE v_fecha_fin DATE;
    DECLARE v_estado VARCHAR(20);
    DECLARE v_usuario_activo BOOLEAN;
    DECLARE v_duracion INT;
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_otras INT;
    DECLARE v_dias_anticipacion INT DEFAULT 7;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_resultado = 'Error: No fue posible renovar la membresía.';
    END;

    IF p_metodo NOT IN ('Efectivo', 'Tarjeta', 'Sinpe') THEN
        SET p_resultado = 'Error: Método de pago no válido.';
        LEAVE proc;
    END IF;

    START TRANSACTION;
    -- Se bloquean la membresía y su socio para que una segunda solicitud espere y vea el resultado de la primera
    SELECT m.socio_id, m.plan_id, m.fecha_fin, m.estado, u.activo
    INTO v_socio_id, v_plan_id, v_fecha_fin, v_estado, v_usuario_activo
    FROM membresias m
    INNER JOIN socios s ON s.id = m.socio_id
    INNER JOIN usuarios u ON u.id = s.usuario_id
    WHERE m.id = p_membresia_id
    FOR UPDATE;

    IF v_socio_id IS NULL THEN
        ROLLBACK;
        SET p_resultado = 'Error: La membresía no existe.';
        LEAVE proc;
    END IF;

    IF v_estado = 'Cancelada' THEN
        ROLLBACK;
        SET p_resultado = 'Error: No se puede renovar una membresía cancelada.';
        LEAVE proc;
    END IF;

    IF v_usuario_activo = 0 THEN
        ROLLBACK;
        SET p_resultado = 'Error: El usuario del socio está desactivado.';
        LEAVE proc;
    END IF;

    SELECT duracion_dias, precio INTO v_duracion, v_precio
    FROM planes
    WHERE id = v_plan_id AND activo = 1;

    IF v_duracion IS NULL THEN
        ROLLBACK;
        SET p_resultado = 'Error: El plan de la membresía ya no está activo.';
        LEAVE proc;
    END IF;

    SELECT COUNT(*) INTO v_otras
    FROM membresias
    WHERE socio_id = v_socio_id AND id <> p_membresia_id
      AND estado = 'Activa' AND fecha_fin >= CURDATE();

    IF v_otras > 0 THEN
        ROLLBACK;
        SET p_resultado = 'Error: El socio ya tiene otra membresía activa.';
        LEAVE proc;
    END IF;

    IF v_fecha_fin >= CURDATE() THEN
        -- Solo se adelanta el pago en la última semana; así un pago repetido no extiende dos períodos
        IF DATEDIFF(v_fecha_fin, CURDATE()) > v_dias_anticipacion THEN
            ROLLBACK;
            SET p_resultado = 'Error: La membresía solo se puede renovar en sus últimos 7 días de vigencia.';
            LEAVE proc;
        END IF;

        UPDATE membresias
        SET fecha_fin = DATE_ADD(v_fecha_fin, INTERVAL v_duracion DAY)
        WHERE id = p_membresia_id;

        INSERT INTO pagos (membresia_id, monto, fecha_pago, metodo)
        VALUES (p_membresia_id, v_precio, NOW(), p_metodo);
    ELSE
        -- Una membresía vencida no se reescribe: se abre un período nuevo para no perder el historial
        UPDATE membresias
        SET estado = 'Vencida'
        WHERE id = p_membresia_id AND estado = 'Activa';

        INSERT INTO membresias (socio_id, plan_id, fecha_inicio, fecha_fin, estado)
        VALUES (v_socio_id, v_plan_id, CURDATE(), DATE_ADD(CURDATE(), INTERVAL v_duracion - 1 DAY), 'Activa');

        INSERT INTO pagos (membresia_id, monto, fecha_pago, metodo)
        VALUES (LAST_INSERT_ID(), v_precio, NOW(), p_metodo);
    END IF;
    COMMIT;

    SET p_resultado = 'Membresía renovada exitosamente.';
END //

-- Procedimiento Almacenado: Reservar clase con validación de membresía y cupo
CREATE PROCEDURE sp_reservar_clase(
    IN p_socio_id INT,
    IN p_clase_id INT,
    IN p_fecha_clase DATE,
    OUT p_resultado VARCHAR(150)
)
proc: BEGIN
    DECLARE v_dia TINYINT;
    DECLARE v_cupo INT;
    DECLARE v_activa BOOLEAN;
    DECLARE v_hora_inicio TIME;
    DECLARE v_usuario_activo BOOLEAN;
    DECLARE v_vigente INT;
    DECLARE v_ocupados INT;
    DECLARE v_reserva_id INT;
    DECLARE v_estado VARCHAR(20);
    DECLARE v_bloqueo INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_resultado = 'Error: No fue posible registrar la reserva.';
    END;

    SELECT u.activo INTO v_usuario_activo
    FROM socios s
    INNER JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.id = p_socio_id;

    IF v_usuario_activo IS NULL THEN
        SET p_resultado = 'Error: El socio no existe.';
        LEAVE proc;
    END IF;

    IF v_usuario_activo = 0 THEN
        SET p_resultado = 'Error: El usuario del socio está desactivado.';
        LEAVE proc;
    END IF;

    SELECT dia_semana, cupo_maximo, activa, hora_inicio INTO v_dia, v_cupo, v_activa, v_hora_inicio
    FROM clases
    WHERE id = p_clase_id;

    IF v_dia IS NULL THEN
        SET p_resultado = 'Error: La clase no existe.';
        LEAVE proc;
    END IF;

    IF v_activa = 0 THEN
        SET p_resultado = 'Error: La clase no está disponible.';
        LEAVE proc;
    END IF;

    IF p_fecha_clase < CURDATE() THEN
        SET p_resultado = 'Error: No se puede reservar una fecha pasada.';
        LEAVE proc;
    END IF;

    IF WEEKDAY(p_fecha_clase) + 1 <> v_dia THEN
        SET p_resultado = 'Error: La fecha no coincide con el día de la clase.';
        LEAVE proc;
    END IF;

    IF p_fecha_clase = CURDATE() AND v_hora_inicio <= CURTIME() THEN
        SET p_resultado = 'Error: La clase de hoy ya inició, no se puede reservar.';
        LEAVE proc;
    END IF;

    SELECT COUNT(*) INTO v_vigente
    FROM membresias
    WHERE socio_id = p_socio_id AND estado = 'Activa'
      AND p_fecha_clase BETWEEN fecha_inicio AND fecha_fin;

    IF v_vigente = 0 THEN
        SET p_resultado = 'Error: El socio no tiene una membresía vigente para esa fecha.';
        LEAVE proc;
    END IF;

    START TRANSACTION;
    -- Bloquea la clase para que dos reservas simultáneas no superen el cupo
    SELECT id INTO v_bloqueo FROM clases WHERE id = p_clase_id FOR UPDATE;

    SELECT id, estado INTO v_reserva_id, v_estado
    FROM reservas
    WHERE socio_id = p_socio_id AND clase_id = p_clase_id AND fecha_clase = p_fecha_clase;

    IF v_reserva_id IS NOT NULL AND v_estado <> 'Cancelada' THEN
        ROLLBACK;
        SET p_resultado = 'Error: El socio ya tiene una reserva para esa clase.';
        LEAVE proc;
    END IF;

    SELECT COUNT(*) INTO v_ocupados
    FROM reservas
    WHERE clase_id = p_clase_id AND fecha_clase = p_fecha_clase AND estado <> 'Cancelada';

    IF v_ocupados >= v_cupo THEN
        ROLLBACK;
        SET p_resultado = 'Error: La clase no tiene cupo disponible.';
        LEAVE proc;
    END IF;

    IF v_reserva_id IS NOT NULL THEN
        UPDATE reservas SET estado = 'Reservada' WHERE id = v_reserva_id;
    ELSE
        INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado)
        VALUES (p_socio_id, p_clase_id, p_fecha_clase, 'Reservada');
    END IF;
    COMMIT;

    SET p_resultado = 'Reserva registrada exitosamente.';
END //

-- Procedimiento Almacenado: Registrar la entrada (check-in) de un socio
CREATE PROCEDURE sp_registrar_asistencia(
    IN p_socio_id INT,
    OUT p_resultado VARCHAR(150)
)
proc: BEGIN
    DECLARE v_usuario_activo BOOLEAN;
    DECLARE v_vigente INT;
    DECLARE v_entradas INT;
    DECLARE v_marcadas INT;
    DECLARE v_bloqueo INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_resultado = 'Error: No fue posible registrar la asistencia.';
    END;

    SELECT u.activo INTO v_usuario_activo
    FROM socios s
    INNER JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.id = p_socio_id;

    IF v_usuario_activo IS NULL THEN
        SET p_resultado = 'Error: El socio no existe.';
        LEAVE proc;
    END IF;

    IF v_usuario_activo = 0 THEN
        SET p_resultado = 'Error: El usuario del socio está desactivado.';
        LEAVE proc;
    END IF;

    SELECT COUNT(*) INTO v_vigente
    FROM membresias
    WHERE socio_id = p_socio_id AND estado = 'Activa'
      AND CURDATE() BETWEEN fecha_inicio AND fecha_fin;

    IF v_vigente = 0 THEN
        SET p_resultado = 'Error: El socio no tiene una membresía vigente.';
        LEAVE proc;
    END IF;

    START TRANSACTION;
    SELECT id INTO v_bloqueo FROM socios WHERE id = p_socio_id FOR UPDATE;

    SELECT COUNT(*) INTO v_entradas
    FROM asistencias
    WHERE socio_id = p_socio_id AND DATE(fecha_hora_entrada) = CURDATE();

    IF v_entradas = 0 THEN
        INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES (p_socio_id, NOW());
    END IF;

    -- Solo cuenta como asistida la clase que empieza dentro de la próxima hora o que está en curso;
    -- si el socio vuelve más tarde para otra clase, marca de nuevo y se registra esa reserva
    UPDATE reservas r
    INNER JOIN clases c ON c.id = r.clase_id
    SET r.estado = 'Asistió'
    WHERE r.socio_id = p_socio_id AND r.fecha_clase = CURDATE() AND r.estado = 'Reservada'
      AND CURTIME() BETWEEN SUBTIME(c.hora_inicio, '01:00:00') AND c.hora_fin;
    SET v_marcadas = ROW_COUNT();

    IF v_entradas > 0 AND v_marcadas = 0 THEN
        ROLLBACK;
        SET p_resultado = 'Error: El socio ya registró su entrada hoy.';
        LEAVE proc;
    END IF;
    COMMIT;

    IF v_entradas > 0 THEN
        SET p_resultado = 'Asistencia a la clase registrada exitosamente.';
    ELSE
        SET p_resultado = 'Asistencia registrada exitosamente.';
    END IF;
END //

-- Procedimiento Almacenado: Asignar rutina nueva y finalizar la anterior
CREATE PROCEDURE sp_asignar_rutina(
    IN p_socio_id INT,
    IN p_entrenador_id INT,
    IN p_nombre VARCHAR(100),
    IN p_objetivo VARCHAR(150),
    IN p_fecha_inicio DATE,
    IN p_fecha_fin DATE,
    OUT p_resultado VARCHAR(150)
)
proc: BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_resultado = 'Error: No fue posible asignar la rutina.';
    END;

    IF NOT EXISTS (SELECT 1 FROM socios WHERE id = p_socio_id) THEN
        SET p_resultado = 'Error: El socio no existe.';
        LEAVE proc;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM entrenadores WHERE id = p_entrenador_id) THEN
        SET p_resultado = 'Error: El entrenador no existe.';
        LEAVE proc;
    END IF;

    IF p_fecha_fin IS NOT NULL AND p_fecha_fin < p_fecha_inicio THEN
        SET p_resultado = 'Error: La fecha de fin no puede ser anterior a la de inicio.';
        LEAVE proc;
    END IF;

    START TRANSACTION;
    UPDATE rutinas
    SET estado = 'Finalizada'
    WHERE socio_id = p_socio_id AND estado = 'Activa';

    INSERT INTO rutinas (socio_id, entrenador_id, nombre, objetivo, fecha_inicio, fecha_fin, estado)
    VALUES (p_socio_id, p_entrenador_id, p_nombre, p_objetivo, p_fecha_inicio, p_fecha_fin, 'Activa');
    COMMIT;

    SET p_resultado = 'Rutina asignada exitosamente.';
END //

-- Procedimiento Almacenado: Marcar como vencidas las membresías cuya fecha de fin ya pasó
CREATE PROCEDURE sp_actualizar_membresias_vencidas(
    OUT p_resultado VARCHAR(150)
)
BEGIN
    UPDATE membresias
    SET estado = 'Vencida'
    WHERE estado = 'Activa' AND fecha_fin < CURDATE();

    SET p_resultado = CONCAT(ROW_COUNT(), ' membresías actualizadas a Vencida.');
END //

-- SP para obtener reservas de un socio
CREATE PROCEDURE sp_obtener_reservas_socio(
    IN p_socio_id INT
)
BEGIN
    SELECT r.id, r.fecha_clase, r.estado, c.id AS clase_id, d.nombre AS disciplina,
           c.hora_inicio, c.hora_fin, c.sala, e.nombre_completo AS entrenador
    FROM reservas r
    INNER JOIN clases c ON r.clase_id = c.id
    INNER JOIN disciplinas d ON c.disciplina_id = d.id
    INNER JOIN entrenadores e ON c.entrenador_id = e.id
    WHERE r.socio_id = p_socio_id
    ORDER BY r.fecha_clase DESC, c.hora_inicio;
END //

-- SP para obtener reservas de una clase
CREATE PROCEDURE sp_obtener_reservas_clase(
    IN p_clase_id INT
)
BEGIN
    SELECT r.id, r.fecha_clase, r.estado, s.id AS socio_id, s.cedula, s.nombre_completo AS socio
    FROM reservas r
    INNER JOIN socios s ON r.socio_id = s.id
    WHERE r.clase_id = p_clase_id
    ORDER BY r.fecha_clase DESC, s.nombre_completo;
END //

DELIMITER ;

-- Contraseña de prueba de todos los usuarios sembrados: Gimnasio2026
-- Datos iniciales (seeders)
INSERT INTO roles (nombre) VALUES ('Admin'), ('Entrenador'), ('Socio');

INSERT INTO disciplinas (nombre) VALUES
    ('Musculación'), ('Yoga'), ('Spinning'), ('CrossFit'), ('Pilates'), ('Zumba');

INSERT INTO usuarios (username, password, rol_id, activo) VALUES
    ('admin', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 1, 1),
    ('lvargas', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 2, 1),
    ('drojas', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 2, 1),
    ('mquesada', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 2, 1),
    ('acampos', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 2, 1),
    ('cmora', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('mfernandez', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('jramirez', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('achaves', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('lalvarado', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('sherrera', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('durena', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('vsalas', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('anavarro', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('gmendez', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('farias', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('dporras', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('rcordero', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('pjimenez', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('svillalobos', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('cguzman', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('emurillo', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('nsolano', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('psanchez', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1),
    ('icastro', '$2y$12$oNrkZEotszmnHnbgu5c1YeokfaVrpAk5cvh3h5MTVLgon2QXDjdD2', 3, 1);

INSERT INTO administradores (usuario_id, nombre_completo) VALUES (1, 'Administrador General');

INSERT INTO entrenadores (usuario_id, disciplina_id, nombre_completo, certificacion, telefono) VALUES
    (2, 2, 'Laura Vargas Solís', 'Instructora certificada de Yoga RYT-200', '8814-2231'),
    (3, 3, 'Diego Rojas Mora', 'Certificación Internacional de Spinning', '8702-5512'),
    (4, 4, 'Mario Quesada Brenes', 'CrossFit Level 2 Trainer', '8390-7745'),
    (5, 1, 'Andrea Campos Jiménez', 'Entrenadora personal NSCA-CPT', '8655-1098');

INSERT INTO socios (usuario_id, cedula, nombre_completo, fecha_nacimiento, telefono, foto, fecha_registro) VALUES
    (6, '1-1234-0567', 'Carlos Mora Araya', '1995-04-12', '8811-2345', NULL, '2026-04-01'),
    (7, '2-0456-0789', 'María Fernández Soto', '1998-09-30', '8722-6789', NULL, '2026-05-22'),
    (8, '1-1567-0234', 'José Ramírez Castro', '1990-01-18', '8633-1122', NULL, '2026-07-08'),
    (9, '3-0345-0876', 'Ana Chaves Vindas', '2001-06-05', '8544-3344', NULL, '2026-07-11'),
    (10, '1-1789-0345', 'Luis Alvarado Pérez', '1987-11-22', '8455-5566', NULL, '2026-08-14'),
    (11, '4-0234-0567', 'Sofía Herrera Monge', '1999-03-14', '8366-7788', NULL, '2026-08-25'),
    (12, '1-1456-0890', 'Daniel Ureña Calderón', '1993-08-09', '8277-9900', NULL, '2026-03-28'),
    (13, '2-0678-0123', 'Valeria Salas Rodríguez', '2000-12-01', '8188-1212', NULL, '2026-08-25'),
    (14, '1-1890-0456', 'Andrés Navarro Barquero', '1985-05-27', '7099-3434', NULL, '2026-04-28'),
    (15, '5-0123-0678', 'Gabriela Méndez Zúñiga', '1996-02-19', '7011-5656', NULL, '2026-08-25'),
    (16, '1-1345-0789', 'Fernando Arias Valverde', '1992-07-03', '7022-7878', NULL, '2026-08-02'),
    (17, '6-0234-0901', 'Daniela Porras Segura', '1997-10-25', '7033-9090', NULL, '2026-08-08'),
    (18, '1-1678-0012', 'Ricardo Cordero Molina', '1989-04-08', '6044-1313', NULL, '2026-07-22'),
    (19, '2-0789-0345', 'Paula Jiménez Rojas', '2002-01-16', '6055-2424', NULL, '2026-06-17'),
    (20, '1-1901-0678', 'Sebastián Villalobos Ruiz', '1994-09-11', '6066-3535', NULL, '2026-08-25'),
    (21, '3-0456-0123', 'Camila Guzmán Leiva', '1998-06-29', '6077-4646', NULL, '2026-11-02'),
    (22, '1-1012-0456', 'Esteban Murillo Céspedes', '1991-03-07', '6088-5757', NULL, '2026-08-20'),
    (23, '7-0123-0789', 'Natalia Solano Quirós', '2003-08-21', '6099-6868', NULL, '2026-10-05'),
    (24, '1-1123-0890', 'Pablo Sánchez Badilla', '1986-12-13', '8100-7979', NULL, '2026-08-28'),
    (25, '2-0890-0567', 'Isabel Castro Marín', '1995-11-02', '8211-8080', NULL, '2026-10-12');

INSERT INTO planes (nombre, duracion_dias, precio, activo) VALUES
    ('Mensual', 30, 25000.00, 1),
    ('Trimestral', 90, 65000.00, 1),
    ('Semestral', 180, 120000.00, 1),
    ('Anual', 365, 220000.00, 1);

INSERT INTO ejercicios (nombre, grupo_muscular, descripcion) VALUES
    ('Press de banca', 'Pecho', 'Ejercicio de pecho'),
    ('Press inclinado con mancuernas', 'Pecho', 'Ejercicio de pecho'),
    ('Aperturas con mancuernas', 'Pecho', 'Ejercicio de pecho'),
    ('Fondos en paralelas', 'Pecho', 'Ejercicio de pecho'),
    ('Dominadas', 'Espalda', 'Ejercicio de espalda'),
    ('Remo con barra', 'Espalda', 'Ejercicio de espalda'),
    ('Jalón al pecho', 'Espalda', 'Ejercicio de espalda'),
    ('Remo en polea baja', 'Espalda', 'Ejercicio de espalda'),
    ('Sentadilla con barra', 'Piernas', 'Ejercicio de piernas'),
    ('Prensa de piernas', 'Piernas', 'Ejercicio de piernas'),
    ('Peso muerto rumano', 'Piernas', 'Ejercicio de piernas'),
    ('Zancadas', 'Piernas', 'Ejercicio de piernas'),
    ('Extensión de cuádriceps', 'Piernas', 'Ejercicio de piernas'),
    ('Curl femoral', 'Piernas', 'Ejercicio de piernas'),
    ('Elevación de talones', 'Piernas', 'Ejercicio de piernas'),
    ('Press militar', 'Hombros', 'Ejercicio de hombros'),
    ('Elevaciones laterales', 'Hombros', 'Ejercicio de hombros'),
    ('Pájaros con mancuernas', 'Hombros', 'Ejercicio de hombros'),
    ('Curl con barra', 'Bíceps', 'Ejercicio de bíceps'),
    ('Curl martillo', 'Bíceps', 'Ejercicio de bíceps'),
    ('Press francés', 'Tríceps', 'Ejercicio de tríceps'),
    ('Extensión de tríceps en polea', 'Tríceps', 'Ejercicio de tríceps'),
    ('Plancha abdominal', 'Core', 'Ejercicio de core'),
    ('Crunch en máquina', 'Core', 'Ejercicio de core'),
    ('Elevación de piernas colgado', 'Core', 'Ejercicio de core'),
    ('Rueda abdominal', 'Core', 'Ejercicio de core'),
    ('Burpees', 'Cuerpo completo', 'Ejercicio de cuerpo completo'),
    ('Kettlebell swing', 'Cuerpo completo', 'Ejercicio de cuerpo completo'),
    ('Remo en ergómetro', 'Cardio', 'Ejercicio de cardio'),
    ('Caminadora inclinada', 'Cardio', 'Ejercicio de cardio');

INSERT INTO clases (disciplina_id, entrenador_id, dia_semana, hora_inicio, hora_fin, cupo_maximo, sala, activa) VALUES
    (2, 1, 1, '06:00:00', '07:00:00', 15, 'Sala 2', 1),
    (2, 1, 3, '18:00:00', '19:00:00', 15, 'Sala 2', 1),
    (5, 1, 5, '07:00:00', '08:00:00', 12, 'Sala 2', 1),
    (5, 1, 2, '17:00:00', '18:00:00', 12, 'Sala 2', 1),
    (3, 2, 1, '18:00:00', '19:00:00', 20, 'Sala de ciclismo', 1),
    (3, 2, 4, '06:00:00', '07:00:00', 20, 'Sala de ciclismo', 1),
    (6, 2, 3, '19:00:00', '20:00:00', 25, 'Sala 1', 1),
    (6, 2, 6, '09:00:00', '10:00:00', 25, 'Sala 1', 1),
    (4, 3, 2, '06:00:00', '07:00:00', 12, 'Box', 1),
    (4, 3, 4, '18:00:00', '19:00:00', 12, 'Box', 1),
    (4, 3, 6, '08:00:00', '09:00:00', 12, 'Box', 1),
    (1, 4, 5, '17:00:00', '18:00:00', 10, 'Sala de pesas', 1);

INSERT INTO membresias (socio_id, plan_id, fecha_inicio, fecha_fin, estado) VALUES
    (1, 1, '2026-09-16', '2026-10-15', 'Vencida'),
    (1, 1, '2026-10-16', '2026-11-14', 'Vencida'),
    (1, 1, '2026-11-15', '2026-12-14', 'Activa'),
    (2, 1, '2026-09-08', '2026-10-07', 'Vencida'),
    (2, 1, '2026-11-05', '2026-12-04', 'Activa'),
    (3, 2, '2026-09-15', '2026-12-13', 'Activa'),
    (4, 3, '2026-09-01', '2027-02-27', 'Activa'),
    (5, 1, '2026-09-16', '2026-10-15', 'Vencida'),
    (5, 1, '2026-10-16', '2026-11-14', 'Vencida'),
    (6, 1, '2026-09-09', '2026-10-08', 'Vencida'),
    (6, 1, '2026-10-09', '2026-11-07', 'Vencida'),
    (6, 4, '2026-11-08', '2027-11-07', 'Activa'),
    (7, 1, '2026-09-12', '2026-10-11', 'Vencida'),
    (7, 1, '2026-11-06', '2026-12-05', 'Activa'),
    (8, 1, '2026-09-17', '2026-10-16', 'Vencida'),
    (8, 1, '2026-10-17', '2026-11-15', 'Vencida'),
    (8, 1, '2026-11-16', '2026-12-15', 'Activa'),
    (9, 1, '2026-09-03', '2026-10-02', 'Vencida'),
    (9, 1, '2026-10-03', '2026-11-01', 'Vencida'),
    (9, 1, '2026-11-02', '2026-11-20', 'Cancelada'),
    (10, 1, '2026-09-15', '2026-10-14', 'Vencida'),
    (10, 2, '2026-10-21', '2027-01-18', 'Activa'),
    (11, 1, '2026-09-19', '2026-10-18', 'Vencida'),
    (11, 3, '2026-10-19', '2027-04-16', 'Activa'),
    (12, 1, '2026-09-12', '2026-10-11', 'Vencida'),
    (12, 1, '2026-10-12', '2026-11-10', 'Vencida'),
    (13, 1, '2026-09-13', '2026-10-12', 'Vencida'),
    (13, 3, '2026-10-13', '2027-04-10', 'Activa'),
    (14, 1, '2026-09-18', '2026-10-17', 'Vencida'),
    (14, 1, '2026-11-05', '2026-12-04', 'Activa'),
    (15, 1, '2026-09-20', '2026-10-19', 'Vencida'),
    (15, 1, '2026-10-20', '2026-11-18', 'Vencida'),
    (15, 2, '2026-11-19', '2027-02-16', 'Activa'),
    (16, 1, '2026-11-02', '2026-12-01', 'Activa'),
    (17, 1, '2026-09-09', '2026-10-08', 'Vencida'),
    (17, 1, '2026-10-09', '2026-11-07', 'Vencida'),
    (17, 3, '2026-11-08', '2027-05-06', 'Activa'),
    (18, 1, '2026-10-05', '2026-11-03', 'Vencida'),
    (19, 1, '2026-09-01', '2026-09-30', 'Vencida'),
    (19, 1, '2026-10-01', '2026-10-30', 'Vencida'),
    (19, 1, '2026-10-31', '2026-11-29', 'Activa'),
    (20, 1, '2026-10-12', '2026-11-10', 'Vencida'),
    (20, 1, '2026-11-11', '2026-12-10', 'Activa');

INSERT INTO pagos (membresia_id, monto, fecha_pago, metodo) VALUES
    (1, 25000.00, '2026-09-16 14:00:00', 'Sinpe'),
    (2, 25000.00, '2026-10-16 15:45:00', 'Tarjeta'),
    (3, 25000.00, '2026-11-15 08:45:00', 'Efectivo'),
    (4, 25000.00, '2026-09-08 19:00:00', 'Sinpe'),
    (5, 25000.00, '2026-11-05 17:45:00', 'Sinpe'),
    (6, 65000.00, '2026-09-15 13:30:00', 'Sinpe'),
    (7, 120000.00, '2026-09-01 12:30:00', 'Sinpe'),
    (8, 25000.00, '2026-09-16 18:45:00', 'Tarjeta'),
    (9, 25000.00, '2026-10-16 12:15:00', 'Tarjeta'),
    (10, 25000.00, '2026-09-09 19:30:00', 'Efectivo'),
    (11, 25000.00, '2026-10-09 06:15:00', 'Sinpe'),
    (12, 220000.00, '2026-11-08 20:45:00', 'Sinpe'),
    (13, 25000.00, '2026-09-12 20:45:00', 'Tarjeta'),
    (14, 25000.00, '2026-11-06 20:15:00', 'Tarjeta'),
    (15, 25000.00, '2026-09-17 17:45:00', 'Tarjeta'),
    (16, 25000.00, '2026-10-17 14:45:00', 'Tarjeta'),
    (17, 25000.00, '2026-11-16 14:00:00', 'Tarjeta'),
    (18, 25000.00, '2026-09-03 11:45:00', 'Efectivo'),
    (19, 25000.00, '2026-10-03 13:30:00', 'Tarjeta'),
    (20, 25000.00, '2026-11-02 20:15:00', 'Tarjeta'),
    (21, 25000.00, '2026-09-15 19:45:00', 'Efectivo'),
    (22, 65000.00, '2026-10-21 16:30:00', 'Tarjeta'),
    (23, 25000.00, '2026-09-19 11:00:00', 'Efectivo'),
    (24, 120000.00, '2026-10-19 17:45:00', 'Efectivo'),
    (25, 25000.00, '2026-09-12 13:00:00', 'Efectivo'),
    (26, 25000.00, '2026-10-12 06:45:00', 'Sinpe'),
    (27, 25000.00, '2026-09-13 14:00:00', 'Sinpe'),
    (28, 120000.00, '2026-10-13 18:15:00', 'Efectivo'),
    (29, 25000.00, '2026-09-18 07:00:00', 'Sinpe'),
    (30, 25000.00, '2026-11-05 10:30:00', 'Efectivo'),
    (31, 25000.00, '2026-09-20 06:30:00', 'Sinpe'),
    (32, 25000.00, '2026-10-20 15:45:00', 'Sinpe'),
    (33, 65000.00, '2026-11-19 17:15:00', 'Sinpe'),
    (34, 25000.00, '2026-11-02 09:45:00', 'Sinpe'),
    (35, 25000.00, '2026-09-09 08:30:00', 'Efectivo'),
    (36, 25000.00, '2026-10-09 12:15:00', 'Efectivo'),
    (37, 120000.00, '2026-11-08 18:30:00', 'Sinpe'),
    (38, 25000.00, '2026-10-05 12:45:00', 'Efectivo'),
    (39, 25000.00, '2026-09-01 14:15:00', 'Tarjeta'),
    (40, 25000.00, '2026-10-01 06:00:00', 'Tarjeta'),
    (41, 25000.00, '2026-10-31 20:00:00', 'Efectivo'),
    (42, 25000.00, '2026-10-12 19:30:00', 'Sinpe'),
    (43, 25000.00, '2026-11-11 11:00:00', 'Efectivo');

INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado) VALUES
    (4, 10, '2026-09-03', 'Asistió'),
    (9, 11, '2026-09-05', 'Cancelada'),
    (19, 8, '2026-09-05', 'Asistió'),
    (19, 5, '2026-09-07', 'Asistió'),
    (4, 9, '2026-09-08', 'Reservada'),
    (2, 2, '2026-09-09', 'Asistió'),
    (4, 10, '2026-09-10', 'Reservada'),
    (6, 10, '2026-09-10', 'Asistió'),
    (17, 3, '2026-09-11', 'Asistió'),
    (19, 3, '2026-09-11', 'Asistió'),
    (6, 8, '2026-09-12', 'Asistió'),
    (19, 8, '2026-09-12', 'Reservada'),
    (19, 5, '2026-09-14', 'Asistió'),
    (13, 9, '2026-09-15', 'Asistió'),
    (1, 6, '2026-09-17', 'Reservada'),
    (3, 10, '2026-09-17', 'Asistió'),
    (4, 10, '2026-09-17', 'Asistió'),
    (5, 10, '2026-09-17', 'Asistió'),
    (14, 3, '2026-09-18', 'Asistió'),
    (17, 3, '2026-09-18', 'Reservada'),
    (1, 11, '2026-09-19', 'Asistió'),
    (2, 8, '2026-09-19', 'Reservada'),
    (6, 8, '2026-09-19', 'Asistió'),
    (9, 11, '2026-09-19', 'Asistió'),
    (10, 8, '2026-09-19', 'Asistió'),
    (11, 8, '2026-09-19', 'Reservada'),
    (11, 11, '2026-09-19', 'Asistió'),
    (14, 11, '2026-09-19', 'Asistió'),
    (19, 8, '2026-09-19', 'Asistió'),
    (1, 5, '2026-09-21', 'Cancelada'),
    (8, 1, '2026-09-21', 'Asistió'),
    (19, 5, '2026-09-21', 'Asistió'),
    (4, 9, '2026-09-22', 'Asistió'),
    (8, 4, '2026-09-22', 'Asistió'),
    (15, 9, '2026-09-22', 'Asistió'),
    (2, 2, '2026-09-23', 'Asistió'),
    (5, 7, '2026-09-23', 'Asistió'),
    (1, 6, '2026-09-24', 'Reservada'),
    (3, 10, '2026-09-24', 'Asistió'),
    (4, 10, '2026-09-24', 'Asistió'),
    (5, 10, '2026-09-24', 'Reservada'),
    (17, 6, '2026-09-24', 'Asistió'),
    (3, 12, '2026-09-25', 'Asistió'),
    (3, 3, '2026-09-25', 'Asistió'),
    (8, 3, '2026-09-25', 'Asistió'),
    (12, 3, '2026-09-25', 'Asistió'),
    (13, 3, '2026-09-25', 'Cancelada'),
    (17, 3, '2026-09-25', 'Reservada'),
    (19, 3, '2026-09-25', 'Asistió'),
    (1, 11, '2026-09-26', 'Reservada'),
    (7, 11, '2026-09-26', 'Reservada'),
    (9, 11, '2026-09-26', 'Asistió'),
    (10, 8, '2026-09-26', 'Asistió'),
    (11, 8, '2026-09-26', 'Reservada'),
    (1, 5, '2026-09-28', 'Asistió'),
    (19, 5, '2026-09-28', 'Asistió'),
    (8, 4, '2026-09-29', 'Asistió'),
    (13, 9, '2026-09-29', 'Asistió'),
    (15, 9, '2026-09-29', 'Asistió'),
    (2, 2, '2026-09-30', 'Asistió');

INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado) VALUES
    (15, 7, '2026-09-30', 'Asistió'),
    (2, 6, '2026-10-01', 'Asistió'),
    (3, 10, '2026-10-01', 'Reservada'),
    (5, 10, '2026-10-01', 'Reservada'),
    (17, 6, '2026-10-01', 'Asistió'),
    (3, 12, '2026-10-02', 'Asistió'),
    (3, 3, '2026-10-02', 'Asistió'),
    (8, 3, '2026-10-02', 'Asistió'),
    (13, 3, '2026-10-02', 'Asistió'),
    (17, 3, '2026-10-02', 'Cancelada'),
    (19, 3, '2026-10-02', 'Asistió'),
    (2, 8, '2026-10-03', 'Asistió'),
    (6, 8, '2026-10-03', 'Asistió'),
    (9, 11, '2026-10-03', 'Asistió'),
    (11, 8, '2026-10-03', 'Asistió'),
    (11, 11, '2026-10-03', 'Cancelada'),
    (14, 11, '2026-10-03', 'Asistió'),
    (19, 8, '2026-10-03', 'Asistió'),
    (1, 5, '2026-10-05', 'Cancelada'),
    (4, 9, '2026-10-06', 'Asistió'),
    (8, 4, '2026-10-06', 'Asistió'),
    (13, 9, '2026-10-06', 'Asistió'),
    (2, 2, '2026-10-07', 'Asistió'),
    (5, 7, '2026-10-07', 'Reservada'),
    (15, 7, '2026-10-07', 'Asistió'),
    (4, 10, '2026-10-08', 'Asistió'),
    (5, 10, '2026-10-08', 'Asistió'),
    (17, 6, '2026-10-08', 'Cancelada'),
    (3, 12, '2026-10-09', 'Cancelada'),
    (3, 3, '2026-10-09', 'Asistió'),
    (13, 3, '2026-10-09', 'Asistió'),
    (14, 3, '2026-10-09', 'Asistió'),
    (17, 3, '2026-10-09', 'Asistió'),
    (18, 12, '2026-10-09', 'Asistió'),
    (19, 3, '2026-10-09', 'Asistió'),
    (1, 11, '2026-10-10', 'Reservada'),
    (6, 8, '2026-10-10', 'Asistió'),
    (7, 11, '2026-10-10', 'Asistió'),
    (14, 11, '2026-10-10', 'Cancelada'),
    (19, 8, '2026-10-10', 'Reservada'),
    (1, 5, '2026-10-12', 'Asistió'),
    (15, 5, '2026-10-12', 'Asistió'),
    (19, 5, '2026-10-12', 'Asistió'),
    (8, 4, '2026-10-13', 'Cancelada'),
    (13, 9, '2026-10-13', 'Reservada'),
    (15, 9, '2026-10-13', 'Asistió'),
    (5, 7, '2026-10-14', 'Cancelada'),
    (3, 10, '2026-10-15', 'Reservada'),
    (5, 10, '2026-10-15', 'Asistió'),
    (8, 3, '2026-10-16', 'Asistió'),
    (13, 3, '2026-10-16', 'Asistió'),
    (17, 3, '2026-10-16', 'Asistió'),
    (18, 12, '2026-10-16', 'Asistió'),
    (1, 11, '2026-10-17', 'Asistió'),
    (6, 8, '2026-10-17', 'Asistió'),
    (11, 11, '2026-10-17', 'Asistió'),
    (18, 8, '2026-10-17', 'Cancelada'),
    (19, 8, '2026-10-17', 'Asistió'),
    (20, 8, '2026-10-17', 'Asistió'),
    (1, 5, '2026-10-19', 'Asistió');

INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado) VALUES
    (8, 1, '2026-10-19', 'Asistió'),
    (15, 5, '2026-10-19', 'Asistió'),
    (19, 5, '2026-10-19', 'Asistió'),
    (8, 4, '2026-10-20', 'Asistió'),
    (13, 9, '2026-10-20', 'Asistió'),
    (20, 9, '2026-10-20', 'Asistió'),
    (5, 7, '2026-10-21', 'Asistió'),
    (15, 7, '2026-10-21', 'Cancelada'),
    (1, 6, '2026-10-22', 'Cancelada'),
    (3, 10, '2026-10-22', 'Cancelada'),
    (4, 10, '2026-10-22', 'Cancelada'),
    (5, 10, '2026-10-22', 'Asistió'),
    (6, 10, '2026-10-22', 'Asistió'),
    (17, 6, '2026-10-22', 'Cancelada'),
    (3, 3, '2026-10-23', 'Asistió'),
    (8, 3, '2026-10-23', 'Cancelada'),
    (12, 3, '2026-10-23', 'Asistió'),
    (13, 3, '2026-10-23', 'Reservada'),
    (18, 12, '2026-10-23', 'Asistió'),
    (19, 3, '2026-10-23', 'Asistió'),
    (1, 11, '2026-10-24', 'Asistió'),
    (6, 8, '2026-10-24', 'Asistió'),
    (1, 5, '2026-10-26', 'Asistió'),
    (15, 5, '2026-10-26', 'Asistió'),
    (19, 5, '2026-10-26', 'Reservada'),
    (4, 9, '2026-10-27', 'Asistió'),
    (15, 9, '2026-10-27', 'Reservada'),
    (15, 7, '2026-10-28', 'Reservada'),
    (3, 10, '2026-10-29', 'Cancelada'),
    (5, 10, '2026-10-29', 'Asistió'),
    (6, 10, '2026-10-29', 'Reservada'),
    (3, 12, '2026-10-30', 'Asistió'),
    (3, 3, '2026-10-30', 'Asistió'),
    (8, 3, '2026-10-30', 'Asistió'),
    (12, 3, '2026-10-30', 'Asistió'),
    (19, 3, '2026-10-30', 'Asistió'),
    (6, 8, '2026-10-31', 'Asistió'),
    (9, 11, '2026-10-31', 'Asistió'),
    (10, 8, '2026-10-31', 'Asistió'),
    (18, 8, '2026-10-31', 'Asistió'),
    (20, 8, '2026-10-31', 'Asistió'),
    (15, 5, '2026-11-02', 'Asistió'),
    (16, 5, '2026-11-02', 'Asistió'),
    (19, 5, '2026-11-02', 'Asistió'),
    (4, 9, '2026-11-03', 'Asistió'),
    (13, 9, '2026-11-03', 'Cancelada'),
    (20, 9, '2026-11-03', 'Asistió'),
    (15, 7, '2026-11-04', 'Asistió'),
    (16, 2, '2026-11-04', 'Asistió'),
    (16, 7, '2026-11-04', 'Asistió'),
    (1, 6, '2026-11-05', 'Reservada'),
    (3, 10, '2026-11-05', 'Cancelada'),
    (4, 10, '2026-11-05', 'Asistió'),
    (5, 10, '2026-11-05', 'Asistió'),
    (6, 10, '2026-11-05', 'Asistió'),
    (17, 6, '2026-11-05', 'Reservada'),
    (3, 3, '2026-11-06', 'Asistió'),
    (8, 3, '2026-11-06', 'Cancelada'),
    (12, 3, '2026-11-06', 'Asistió'),
    (13, 3, '2026-11-06', 'Reservada');

INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado) VALUES
    (19, 3, '2026-11-06', 'Reservada'),
    (2, 8, '2026-11-07', 'Cancelada'),
    (6, 8, '2026-11-07', 'Asistió'),
    (7, 11, '2026-11-07', 'Asistió'),
    (11, 8, '2026-11-07', 'Asistió'),
    (11, 11, '2026-11-07', 'Asistió'),
    (19, 8, '2026-11-07', 'Reservada'),
    (20, 8, '2026-11-07', 'Reservada'),
    (1, 5, '2026-11-09', 'Asistió'),
    (8, 1, '2026-11-09', 'Asistió'),
    (15, 5, '2026-11-09', 'Asistió'),
    (16, 5, '2026-11-09', 'Asistió'),
    (4, 9, '2026-11-10', 'Asistió'),
    (8, 4, '2026-11-10', 'Asistió'),
    (13, 9, '2026-11-10', 'Reservada'),
    (15, 9, '2026-11-10', 'Asistió'),
    (2, 2, '2026-11-11', 'Asistió'),
    (5, 7, '2026-11-11', 'Asistió'),
    (16, 2, '2026-11-11', 'Asistió'),
    (16, 7, '2026-11-11', 'Cancelada'),
    (1, 6, '2026-11-12', 'Reservada'),
    (2, 6, '2026-11-12', 'Asistió'),
    (4, 10, '2026-11-12', 'Asistió'),
    (5, 10, '2026-11-12', 'Reservada'),
    (3, 12, '2026-11-13', 'Asistió'),
    (3, 3, '2026-11-13', 'Asistió'),
    (14, 3, '2026-11-13', 'Cancelada'),
    (17, 3, '2026-11-13', 'Asistió'),
    (19, 3, '2026-11-13', 'Asistió'),
    (1, 11, '2026-11-14', 'Asistió'),
    (6, 8, '2026-11-14', 'Reservada'),
    (7, 11, '2026-11-14', 'Reservada'),
    (9, 11, '2026-11-14', 'Reservada'),
    (10, 8, '2026-11-14', 'Asistió'),
    (11, 8, '2026-11-14', 'Asistió'),
    (8, 1, '2026-11-16', 'Asistió'),
    (16, 5, '2026-11-16', 'Asistió'),
    (19, 5, '2026-11-16', 'Asistió'),
    (4, 9, '2026-11-17', 'Asistió'),
    (8, 4, '2026-11-17', 'Cancelada'),
    (13, 9, '2026-11-17', 'Asistió'),
    (15, 9, '2026-11-17', 'Reservada'),
    (20, 9, '2026-11-17', 'Asistió'),
    (7, 2, '2026-11-18', 'Reservada'),
    (16, 7, '2026-11-18', 'Reservada'),
    (2, 6, '2026-11-19', 'Cancelada'),
    (4, 10, '2026-11-19', 'Asistió'),
    (6, 10, '2026-11-19', 'Asistió'),
    (3, 12, '2026-11-20', 'Asistió'),
    (8, 3, '2026-11-20', 'Cancelada'),
    (17, 3, '2026-11-20', 'Reservada'),
    (19, 3, '2026-11-20', 'Asistió'),
    (1, 11, '2026-11-21', 'Cancelada'),
    (2, 8, '2026-11-21', 'Asistió'),
    (7, 11, '2026-11-21', 'Asistió'),
    (11, 8, '2026-11-21', 'Asistió'),
    (14, 11, '2026-11-21', 'Asistió'),
    (19, 8, '2026-11-21', 'Reservada'),
    (20, 8, '2026-11-21', 'Asistió'),
    (1, 5, '2026-11-23', 'Reservada');

INSERT INTO reservas (socio_id, clase_id, fecha_clase, estado) VALUES
    (8, 1, '2026-11-23', 'Asistió'),
    (15, 5, '2026-11-23', 'Reservada'),
    (16, 5, '2026-11-23', 'Cancelada'),
    (4, 9, '2026-11-24', 'Asistió'),
    (13, 9, '2026-11-24', 'Asistió'),
    (15, 9, '2026-11-24', 'Asistió'),
    (2, 2, '2026-11-25', 'Asistió'),
    (7, 2, '2026-11-25', 'Asistió'),
    (15, 7, '2026-11-25', 'Asistió'),
    (16, 2, '2026-11-25', 'Asistió'),
    (1, 6, '2026-11-26', 'Asistió'),
    (2, 6, '2026-11-26', 'Asistió'),
    (3, 10, '2026-11-26', 'Asistió'),
    (17, 6, '2026-11-26', 'Reservada'),
    (3, 12, '2026-11-27', 'Asistió'),
    (3, 3, '2026-11-27', 'Asistió'),
    (13, 3, '2026-11-27', 'Asistió'),
    (14, 3, '2026-11-27', 'Asistió'),
    (17, 3, '2026-11-27', 'Asistió'),
    (19, 3, '2026-11-27', 'Asistió'),
    (1, 11, '2026-11-28', 'Reservada'),
    (6, 8, '2026-11-28', 'Reservada'),
    (10, 8, '2026-11-28', 'Reservada'),
    (19, 8, '2026-11-28', 'Reservada'),
    (20, 8, '2026-11-28', 'Reservada'),
    (1, 5, '2026-11-30', 'Reservada'),
    (15, 5, '2026-11-30', 'Reservada'),
    (16, 5, '2026-11-30', 'Reservada'),
    (4, 9, '2026-12-01', 'Reservada'),
    (8, 4, '2026-12-01', 'Reservada'),
    (13, 9, '2026-12-01', 'Reservada'),
    (20, 9, '2026-12-01', 'Reservada'),
    (2, 2, '2026-12-02', 'Reservada'),
    (7, 2, '2026-12-02', 'Reservada'),
    (15, 7, '2026-12-02', 'Reservada'),
    (1, 6, '2026-12-03', 'Reservada'),
    (2, 6, '2026-12-03', 'Reservada'),
    (3, 10, '2026-12-03', 'Reservada'),
    (6, 10, '2026-12-03', 'Reservada'),
    (17, 6, '2026-12-03', 'Reservada'),
    (3, 12, '2026-12-04', 'Reservada'),
    (8, 3, '2026-12-04', 'Reservada'),
    (14, 3, '2026-12-04', 'Reservada'),
    (1, 11, '2026-12-05', 'Reservada'),
    (6, 8, '2026-12-05', 'Reservada'),
    (10, 8, '2026-12-05', 'Reservada'),
    (11, 8, '2026-12-05', 'Reservada'),
    (11, 11, '2026-12-05', 'Reservada'),
    (20, 8, '2026-12-05', 'Reservada');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (19, '2026-09-01 19:45:00'),
    (19, '2026-09-02 12:36:00'),
    (4, '2026-09-02 19:46:00'),
    (19, '2026-09-03 17:10:00'),
    (4, '2026-09-03 17:52:00'),
    (4, '2026-09-04 06:48:00'),
    (19, '2026-09-05 08:55:00'),
    (4, '2026-09-05 14:17:00'),
    (4, '2026-09-07 11:26:00'),
    (19, '2026-09-07 17:46:00'),
    (4, '2026-09-08 18:38:00'),
    (2, '2026-09-08 21:35:00'),
    (2, '2026-09-09 17:36:00'),
    (4, '2026-09-09 18:27:00'),
    (19, '2026-09-10 17:20:00'),
    (6, '2026-09-10 17:46:00'),
    (4, '2026-09-10 17:56:00'),
    (19, '2026-09-11 06:36:00'),
    (17, '2026-09-11 06:52:00'),
    (4, '2026-09-11 15:12:00'),
    (9, '2026-09-12 06:42:00'),
    (6, '2026-09-12 08:48:00'),
    (4, '2026-09-12 19:08:00'),
    (2, '2026-09-14 06:17:00'),
    (9, '2026-09-14 08:35:00'),
    (4, '2026-09-14 17:16:00'),
    (19, '2026-09-14 17:55:00'),
    (12, '2026-09-14 18:52:00'),
    (13, '2026-09-14 20:33:00'),
    (7, '2026-09-14 20:37:00'),
    (13, '2026-09-15 05:45:00'),
    (3, '2026-09-15 06:14:00'),
    (19, '2026-09-15 18:40:00'),
    (4, '2026-09-16 06:22:00'),
    (12, '2026-09-16 07:57:00'),
    (13, '2026-09-16 09:54:00'),
    (9, '2026-09-16 16:34:00'),
    (1, '2026-09-16 18:57:00'),
    (3, '2026-09-16 20:26:00'),
    (19, '2026-09-17 06:56:00'),
    (7, '2026-09-17 07:24:00'),
    (17, '2026-09-17 14:34:00'),
    (4, '2026-09-17 17:32:00'),
    (3, '2026-09-17 17:45:00'),
    (5, '2026-09-17 17:50:00'),
    (2, '2026-09-17 18:06:00'),
    (13, '2026-09-17 18:10:00'),
    (1, '2026-09-17 18:51:00'),
    (8, '2026-09-17 20:00:00'),
    (14, '2026-09-18 06:53:00'),
    (5, '2026-09-18 07:20:00'),
    (3, '2026-09-18 13:13:00'),
    (12, '2026-09-18 18:15:00'),
    (8, '2026-09-18 19:19:00'),
    (4, '2026-09-18 19:39:00'),
    (19, '2026-09-18 20:14:00'),
    (1, '2026-09-18 20:56:00'),
    (12, '2026-09-19 07:35:00'),
    (14, '2026-09-19 07:35:00'),
    (1, '2026-09-19 07:38:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (9, '2026-09-19 07:42:00'),
    (11, '2026-09-19 07:47:00'),
    (4, '2026-09-19 08:12:00'),
    (19, '2026-09-19 08:34:00'),
    (6, '2026-09-19 08:44:00'),
    (10, '2026-09-19 08:45:00'),
    (8, '2026-09-19 17:47:00'),
    (7, '2026-09-19 19:24:00'),
    (8, '2026-09-21 05:33:00'),
    (13, '2026-09-21 06:48:00'),
    (15, '2026-09-21 06:49:00'),
    (14, '2026-09-21 07:42:00'),
    (9, '2026-09-21 15:37:00'),
    (6, '2026-09-21 16:41:00'),
    (7, '2026-09-21 17:46:00'),
    (19, '2026-09-21 17:53:00'),
    (17, '2026-09-21 18:32:00'),
    (11, '2026-09-21 18:54:00'),
    (4, '2026-09-21 20:48:00'),
    (4, '2026-09-22 05:33:00'),
    (15, '2026-09-22 05:35:00'),
    (2, '2026-09-22 06:06:00'),
    (3, '2026-09-22 09:29:00'),
    (11, '2026-09-22 09:58:00'),
    (13, '2026-09-22 14:38:00'),
    (19, '2026-09-22 16:16:00'),
    (8, '2026-09-22 16:47:00'),
    (14, '2026-09-22 18:56:00'),
    (5, '2026-09-22 19:26:00'),
    (10, '2026-09-22 19:46:00'),
    (15, '2026-09-23 06:35:00'),
    (4, '2026-09-23 09:37:00'),
    (19, '2026-09-23 11:55:00'),
    (2, '2026-09-23 17:39:00'),
    (14, '2026-09-23 18:20:00'),
    (5, '2026-09-23 18:53:00'),
    (17, '2026-09-24 05:54:00'),
    (13, '2026-09-24 07:08:00'),
    (19, '2026-09-24 13:52:00'),
    (4, '2026-09-24 17:39:00'),
    (3, '2026-09-24 17:42:00'),
    (11, '2026-09-24 19:35:00'),
    (8, '2026-09-24 20:25:00'),
    (6, '2026-09-24 21:53:00'),
    (15, '2026-09-25 06:10:00'),
    (12, '2026-09-25 06:40:00'),
    (8, '2026-09-25 06:41:00'),
    (19, '2026-09-25 06:48:00'),
    (7, '2026-09-25 09:32:00'),
    (1, '2026-09-25 12:34:00'),
    (3, '2026-09-25 16:33:00'),
    (17, '2026-09-25 20:27:00'),
    (4, '2026-09-25 20:39:00'),
    (9, '2026-09-26 07:33:00'),
    (7, '2026-09-26 08:07:00'),
    (1, '2026-09-26 08:34:00'),
    (10, '2026-09-26 08:35:00'),
    (4, '2026-09-26 13:40:00'),
    (14, '2026-09-26 16:25:00'),
    (3, '2026-09-26 16:45:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (15, '2026-09-26 18:29:00'),
    (11, '2026-09-26 19:09:00'),
    (13, '2026-09-28 07:24:00'),
    (11, '2026-09-28 07:37:00'),
    (5, '2026-09-28 11:43:00'),
    (2, '2026-09-28 16:29:00'),
    (1, '2026-09-28 17:38:00'),
    (19, '2026-09-28 17:45:00'),
    (6, '2026-09-28 18:22:00'),
    (12, '2026-09-28 18:59:00'),
    (4, '2026-09-28 20:35:00'),
    (3, '2026-09-28 20:37:00'),
    (15, '2026-09-29 05:40:00'),
    (13, '2026-09-29 05:49:00'),
    (12, '2026-09-29 06:31:00'),
    (3, '2026-09-29 06:47:00'),
    (1, '2026-09-29 07:25:00'),
    (10, '2026-09-29 10:32:00'),
    (8, '2026-09-29 16:40:00'),
    (9, '2026-09-29 18:44:00'),
    (2, '2026-09-29 18:55:00'),
    (17, '2026-09-30 06:13:00'),
    (1, '2026-09-30 06:33:00'),
    (8, '2026-09-30 06:35:00'),
    (10, '2026-09-30 07:51:00'),
    (13, '2026-09-30 08:03:00'),
    (14, '2026-09-30 08:33:00'),
    (7, '2026-09-30 16:51:00'),
    (2, '2026-09-30 17:48:00'),
    (9, '2026-09-30 17:51:00'),
    (4, '2026-09-30 17:55:00'),
    (15, '2026-09-30 18:47:00'),
    (5, '2026-09-30 19:55:00'),
    (2, '2026-10-01 05:34:00'),
    (17, '2026-10-01 05:37:00'),
    (11, '2026-10-01 06:18:00'),
    (9, '2026-10-01 07:10:00'),
    (13, '2026-10-01 11:04:00'),
    (1, '2026-10-02 06:34:00'),
    (19, '2026-10-02 06:39:00'),
    (13, '2026-10-02 06:40:00'),
    (10, '2026-10-02 06:47:00'),
    (8, '2026-10-02 06:50:00'),
    (6, '2026-10-02 08:35:00'),
    (14, '2026-10-02 14:11:00'),
    (7, '2026-10-02 15:25:00'),
    (3, '2026-10-02 16:48:00'),
    (4, '2026-10-02 17:43:00'),
    (17, '2026-10-02 18:40:00'),
    (9, '2026-10-03 07:31:00'),
    (14, '2026-10-03 07:51:00'),
    (7, '2026-10-03 08:45:00'),
    (19, '2026-10-03 08:45:00'),
    (2, '2026-10-03 08:52:00'),
    (11, '2026-10-03 08:52:00'),
    (6, '2026-10-03 08:55:00'),
    (3, '2026-10-03 10:19:00'),
    (13, '2026-10-03 11:01:00'),
    (4, '2026-10-03 19:43:00'),
    (15, '2026-10-03 20:00:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (1, '2026-10-03 21:37:00'),
    (13, '2026-10-05 07:14:00'),
    (1, '2026-10-05 12:28:00'),
    (9, '2026-10-05 12:45:00'),
    (19, '2026-10-05 17:15:00'),
    (17, '2026-10-05 18:34:00'),
    (8, '2026-10-05 19:01:00'),
    (14, '2026-10-05 19:21:00'),
    (5, '2026-10-05 19:26:00'),
    (15, '2026-10-05 19:35:00'),
    (12, '2026-10-05 20:20:00'),
    (4, '2026-10-06 05:34:00'),
    (13, '2026-10-06 05:38:00'),
    (1, '2026-10-06 13:02:00'),
    (8, '2026-10-06 16:54:00'),
    (7, '2026-10-06 18:43:00'),
    (8, '2026-10-07 09:11:00'),
    (1, '2026-10-07 16:48:00'),
    (3, '2026-10-07 17:39:00'),
    (2, '2026-10-07 17:42:00'),
    (13, '2026-10-07 18:05:00'),
    (12, '2026-10-07 18:12:00'),
    (15, '2026-10-07 18:41:00'),
    (5, '2026-10-07 19:24:00'),
    (3, '2026-10-08 06:48:00'),
    (1, '2026-10-08 14:19:00'),
    (9, '2026-10-08 16:15:00'),
    (4, '2026-10-08 17:35:00'),
    (5, '2026-10-08 17:49:00'),
    (19, '2026-10-08 18:03:00'),
    (10, '2026-10-08 18:54:00'),
    (14, '2026-10-09 06:37:00'),
    (13, '2026-10-09 06:45:00'),
    (3, '2026-10-09 06:47:00'),
    (19, '2026-10-09 06:47:00'),
    (17, '2026-10-09 06:54:00'),
    (7, '2026-10-09 08:00:00'),
    (11, '2026-10-09 09:23:00'),
    (18, '2026-10-09 16:41:00'),
    (1, '2026-10-09 16:47:00'),
    (10, '2026-10-09 17:50:00'),
    (15, '2026-10-09 19:33:00'),
    (12, '2026-10-09 20:05:00'),
    (7, '2026-10-10 07:35:00'),
    (6, '2026-10-10 08:36:00'),
    (4, '2026-10-10 11:19:00'),
    (13, '2026-10-10 14:36:00'),
    (8, '2026-10-10 15:25:00'),
    (14, '2026-10-10 16:50:00'),
    (3, '2026-10-10 16:52:00'),
    (15, '2026-10-10 18:00:00'),
    (17, '2026-10-10 18:02:00'),
    (5, '2026-10-10 19:15:00'),
    (4, '2026-10-12 06:04:00'),
    (5, '2026-10-12 06:45:00'),
    (13, '2026-10-12 07:06:00'),
    (3, '2026-10-12 11:00:00'),
    (19, '2026-10-12 17:32:00'),
    (1, '2026-10-12 17:47:00'),
    (15, '2026-10-12 17:53:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (15, '2026-10-13 05:52:00'),
    (3, '2026-10-13 06:48:00'),
    (14, '2026-10-13 07:50:00'),
    (20, '2026-10-13 08:48:00'),
    (8, '2026-10-13 12:40:00'),
    (4, '2026-10-13 16:35:00'),
    (1, '2026-10-13 17:53:00'),
    (13, '2026-10-13 18:28:00'),
    (19, '2026-10-13 18:33:00'),
    (4, '2026-10-14 06:23:00'),
    (3, '2026-10-14 07:12:00'),
    (15, '2026-10-14 07:12:00'),
    (20, '2026-10-14 08:12:00'),
    (10, '2026-10-14 15:16:00'),
    (14, '2026-10-14 16:50:00'),
    (12, '2026-10-14 18:04:00'),
    (11, '2026-10-14 18:35:00'),
    (19, '2026-10-14 19:41:00'),
    (19, '2026-10-15 06:59:00'),
    (15, '2026-10-15 07:16:00'),
    (18, '2026-10-15 14:18:00'),
    (20, '2026-10-15 17:05:00'),
    (5, '2026-10-15 17:48:00'),
    (11, '2026-10-15 18:25:00'),
    (3, '2026-10-15 19:18:00'),
    (17, '2026-10-16 06:31:00'),
    (13, '2026-10-16 06:45:00'),
    (8, '2026-10-16 06:48:00'),
    (14, '2026-10-16 11:35:00'),
    (4, '2026-10-16 14:06:00'),
    (3, '2026-10-16 14:12:00'),
    (18, '2026-10-16 16:31:00'),
    (5, '2026-10-16 18:53:00'),
    (9, '2026-10-16 21:36:00'),
    (9, '2026-10-17 06:47:00'),
    (5, '2026-10-17 07:16:00'),
    (11, '2026-10-17 07:30:00'),
    (1, '2026-10-17 07:40:00'),
    (6, '2026-10-17 08:35:00'),
    (19, '2026-10-17 08:36:00'),
    (20, '2026-10-17 08:40:00'),
    (13, '2026-10-17 08:44:00'),
    (8, '2026-10-17 09:29:00'),
    (18, '2026-10-17 16:55:00'),
    (14, '2026-10-17 17:18:00'),
    (3, '2026-10-17 20:30:00'),
    (4, '2026-10-17 20:55:00'),
    (8, '2026-10-19 05:41:00'),
    (5, '2026-10-19 07:29:00'),
    (13, '2026-10-19 07:40:00'),
    (4, '2026-10-19 08:47:00'),
    (6, '2026-10-19 09:59:00'),
    (9, '2026-10-19 12:54:00'),
    (20, '2026-10-19 14:26:00'),
    (3, '2026-10-19 15:35:00'),
    (15, '2026-10-19 17:31:00'),
    (1, '2026-10-19 17:33:00'),
    (19, '2026-10-19 17:39:00'),
    (13, '2026-10-20 05:33:00'),
    (20, '2026-10-20 05:55:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (3, '2026-10-20 06:33:00'),
    (17, '2026-10-20 12:25:00'),
    (11, '2026-10-20 12:49:00'),
    (9, '2026-10-20 12:58:00'),
    (4, '2026-10-20 14:51:00'),
    (8, '2026-10-20 16:47:00'),
    (18, '2026-10-20 17:05:00'),
    (15, '2026-10-20 19:08:00'),
    (1, '2026-10-20 21:17:00'),
    (10, '2026-10-21 06:12:00'),
    (4, '2026-10-21 06:40:00'),
    (3, '2026-10-21 06:56:00'),
    (13, '2026-10-21 09:02:00'),
    (20, '2026-10-21 17:45:00'),
    (15, '2026-10-21 18:32:00'),
    (5, '2026-10-21 18:55:00'),
    (12, '2026-10-22 06:05:00'),
    (3, '2026-10-22 10:32:00'),
    (10, '2026-10-22 16:11:00'),
    (15, '2026-10-22 17:02:00'),
    (1, '2026-10-22 17:15:00'),
    (6, '2026-10-22 17:31:00'),
    (9, '2026-10-22 17:31:00'),
    (5, '2026-10-22 17:55:00'),
    (17, '2026-10-22 19:55:00'),
    (12, '2026-10-23 06:36:00'),
    (19, '2026-10-23 06:48:00'),
    (3, '2026-10-23 06:50:00'),
    (18, '2026-10-23 16:45:00'),
    (4, '2026-10-23 18:04:00'),
    (8, '2026-10-23 18:43:00'),
    (11, '2026-10-23 19:55:00'),
    (1, '2026-10-24 07:30:00'),
    (11, '2026-10-24 07:33:00'),
    (6, '2026-10-24 08:51:00'),
    (10, '2026-10-24 11:14:00'),
    (4, '2026-10-24 14:37:00'),
    (18, '2026-10-24 18:46:00'),
    (8, '2026-10-24 18:57:00'),
    (20, '2026-10-24 20:09:00'),
    (8, '2026-10-26 06:56:00'),
    (18, '2026-10-26 08:24:00'),
    (3, '2026-10-26 09:29:00'),
    (13, '2026-10-26 14:07:00'),
    (1, '2026-10-26 17:43:00'),
    (15, '2026-10-26 17:52:00'),
    (10, '2026-10-26 18:37:00'),
    (17, '2026-10-26 20:09:00'),
    (5, '2026-10-26 21:51:00'),
    (4, '2026-10-27 05:35:00'),
    (11, '2026-10-27 06:10:00'),
    (3, '2026-10-27 07:58:00'),
    (8, '2026-10-27 08:33:00'),
    (20, '2026-10-27 08:55:00'),
    (15, '2026-10-27 09:08:00'),
    (12, '2026-10-27 18:25:00'),
    (6, '2026-10-27 19:25:00'),
    (3, '2026-10-28 06:46:00'),
    (15, '2026-10-28 10:40:00'),
    (17, '2026-10-28 17:21:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (20, '2026-10-28 18:01:00'),
    (19, '2026-10-28 19:41:00'),
    (13, '2026-10-28 20:07:00'),
    (12, '2026-10-29 06:55:00'),
    (19, '2026-10-29 07:11:00'),
    (18, '2026-10-29 07:46:00'),
    (10, '2026-10-29 07:51:00'),
    (1, '2026-10-29 09:06:00'),
    (11, '2026-10-29 09:18:00'),
    (13, '2026-10-29 09:32:00'),
    (20, '2026-10-29 09:44:00'),
    (6, '2026-10-29 12:34:00'),
    (4, '2026-10-29 16:00:00'),
    (5, '2026-10-29 17:50:00'),
    (13, '2026-10-30 06:40:00'),
    (19, '2026-10-30 06:43:00'),
    (8, '2026-10-30 06:44:00'),
    (12, '2026-10-30 06:51:00'),
    (20, '2026-10-30 12:53:00'),
    (3, '2026-10-30 16:43:00'),
    (10, '2026-10-30 17:33:00'),
    (5, '2026-10-31 06:18:00'),
    (4, '2026-10-31 06:42:00'),
    (9, '2026-10-31 07:48:00'),
    (10, '2026-10-31 08:30:00'),
    (6, '2026-10-31 08:41:00'),
    (20, '2026-10-31 08:48:00'),
    (18, '2026-10-31 08:54:00'),
    (8, '2026-10-31 17:03:00'),
    (17, '2026-10-31 17:53:00'),
    (11, '2026-10-31 18:29:00'),
    (3, '2026-10-31 19:14:00'),
    (12, '2026-10-31 19:48:00'),
    (5, '2026-11-02 15:24:00'),
    (12, '2026-11-02 17:10:00'),
    (16, '2026-11-02 17:32:00'),
    (15, '2026-11-02 17:41:00'),
    (8, '2026-11-02 17:46:00'),
    (19, '2026-11-02 17:55:00'),
    (10, '2026-11-02 19:33:00'),
    (11, '2026-11-02 20:56:00'),
    (4, '2026-11-02 21:58:00'),
    (4, '2026-11-03 05:30:00'),
    (20, '2026-11-03 05:40:00'),
    (5, '2026-11-03 06:54:00'),
    (13, '2026-11-03 07:17:00'),
    (12, '2026-11-03 08:31:00'),
    (19, '2026-11-03 08:40:00'),
    (1, '2026-11-03 18:26:00'),
    (15, '2026-11-03 18:49:00'),
    (11, '2026-11-03 19:33:00'),
    (20, '2026-11-04 07:14:00'),
    (11, '2026-11-04 07:41:00'),
    (12, '2026-11-04 08:04:00'),
    (3, '2026-11-04 08:05:00'),
    (4, '2026-11-04 16:53:00'),
    (16, '2026-11-04 17:33:00'),
    (8, '2026-11-04 17:41:00'),
    (15, '2026-11-04 18:50:00'),
    (13, '2026-11-04 19:36:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (13, '2026-11-05 07:27:00'),
    (17, '2026-11-05 12:23:00'),
    (4, '2026-11-05 17:36:00'),
    (6, '2026-11-05 17:43:00'),
    (5, '2026-11-05 17:54:00'),
    (15, '2026-11-05 17:57:00'),
    (11, '2026-11-05 18:44:00'),
    (1, '2026-11-05 19:17:00'),
    (17, '2026-11-06 06:07:00'),
    (3, '2026-11-06 06:31:00'),
    (12, '2026-11-06 06:41:00'),
    (8, '2026-11-06 10:04:00'),
    (7, '2026-11-06 12:34:00'),
    (1, '2026-11-06 19:27:00'),
    (5, '2026-11-06 20:17:00'),
    (11, '2026-11-06 21:01:00'),
    (12, '2026-11-07 06:50:00'),
    (17, '2026-11-07 07:26:00'),
    (7, '2026-11-07 07:35:00'),
    (11, '2026-11-07 08:32:00'),
    (6, '2026-11-07 08:46:00'),
    (13, '2026-11-07 09:31:00'),
    (19, '2026-11-07 12:29:00'),
    (20, '2026-11-07 15:37:00'),
    (2, '2026-11-07 16:59:00'),
    (14, '2026-11-07 17:41:00'),
    (4, '2026-11-07 20:08:00'),
    (3, '2026-11-07 20:15:00'),
    (8, '2026-11-09 05:53:00'),
    (11, '2026-11-09 09:16:00'),
    (20, '2026-11-09 10:04:00'),
    (6, '2026-11-09 14:11:00'),
    (12, '2026-11-09 16:25:00'),
    (13, '2026-11-09 16:31:00'),
    (16, '2026-11-09 17:35:00'),
    (15, '2026-11-09 17:46:00'),
    (4, '2026-11-09 17:47:00'),
    (1, '2026-11-09 17:54:00'),
    (3, '2026-11-09 18:54:00'),
    (15, '2026-11-10 05:37:00'),
    (4, '2026-11-10 05:41:00'),
    (1, '2026-11-10 07:59:00'),
    (9, '2026-11-10 12:04:00'),
    (8, '2026-11-10 16:38:00'),
    (14, '2026-11-10 17:14:00'),
    (13, '2026-11-10 17:39:00'),
    (5, '2026-11-10 21:56:00'),
    (1, '2026-11-11 06:46:00'),
    (3, '2026-11-11 07:58:00'),
    (20, '2026-11-11 11:36:00'),
    (4, '2026-11-11 12:44:00'),
    (16, '2026-11-11 17:34:00'),
    (2, '2026-11-11 17:43:00'),
    (5, '2026-11-11 18:50:00'),
    (8, '2026-11-11 18:53:00'),
    (13, '2026-11-11 19:01:00'),
    (2, '2026-11-12 05:38:00'),
    (11, '2026-11-12 06:34:00'),
    (15, '2026-11-12 08:16:00'),
    (20, '2026-11-12 08:26:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (3, '2026-11-12 14:31:00'),
    (14, '2026-11-12 15:12:00'),
    (4, '2026-11-12 17:32:00'),
    (5, '2026-11-12 18:12:00'),
    (19, '2026-11-13 06:40:00'),
    (17, '2026-11-13 06:52:00'),
    (10, '2026-11-13 07:55:00'),
    (2, '2026-11-13 08:08:00'),
    (14, '2026-11-13 12:20:00'),
    (8, '2026-11-13 13:22:00'),
    (4, '2026-11-13 14:29:00'),
    (5, '2026-11-13 14:33:00'),
    (3, '2026-11-13 16:41:00'),
    (20, '2026-11-13 17:12:00'),
    (13, '2026-11-13 18:12:00'),
    (6, '2026-11-13 18:29:00'),
    (11, '2026-11-13 19:11:00'),
    (1, '2026-11-14 07:30:00'),
    (10, '2026-11-14 08:47:00'),
    (11, '2026-11-14 08:49:00'),
    (4, '2026-11-14 09:05:00'),
    (9, '2026-11-14 09:52:00'),
    (5, '2026-11-14 12:23:00'),
    (19, '2026-11-14 12:44:00'),
    (3, '2026-11-14 13:29:00'),
    (8, '2026-11-14 17:17:00'),
    (20, '2026-11-14 18:18:00'),
    (14, '2026-11-14 19:05:00'),
    (8, '2026-11-16 05:46:00'),
    (4, '2026-11-16 06:08:00'),
    (3, '2026-11-16 08:54:00'),
    (2, '2026-11-16 14:34:00'),
    (20, '2026-11-16 16:09:00'),
    (16, '2026-11-16 17:32:00'),
    (19, '2026-11-16 17:53:00'),
    (15, '2026-11-16 19:21:00'),
    (13, '2026-11-16 21:43:00'),
    (20, '2026-11-17 05:30:00'),
    (13, '2026-11-17 05:50:00'),
    (4, '2026-11-17 05:53:00'),
    (9, '2026-11-17 06:19:00'),
    (15, '2026-11-17 08:09:00'),
    (14, '2026-11-17 12:33:00'),
    (11, '2026-11-17 16:21:00'),
    (3, '2026-11-17 19:19:00'),
    (19, '2026-11-17 19:33:00'),
    (17, '2026-11-17 19:51:00'),
    (3, '2026-11-18 06:44:00'),
    (1, '2026-11-18 06:50:00'),
    (7, '2026-11-18 10:50:00'),
    (14, '2026-11-18 16:39:00'),
    (20, '2026-11-18 17:05:00'),
    (6, '2026-11-18 17:23:00'),
    (8, '2026-11-18 18:17:00'),
    (4, '2026-11-18 19:08:00'),
    (3, '2026-11-19 06:20:00'),
    (16, '2026-11-19 06:46:00'),
    (11, '2026-11-19 07:09:00'),
    (20, '2026-11-19 08:28:00'),
    (14, '2026-11-19 08:51:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (15, '2026-11-19 14:44:00'),
    (2, '2026-11-19 16:09:00'),
    (6, '2026-11-19 17:34:00'),
    (4, '2026-11-19 17:54:00'),
    (17, '2026-11-19 18:00:00'),
    (13, '2026-11-19 19:51:00'),
    (11, '2026-11-20 06:25:00'),
    (19, '2026-11-20 06:49:00'),
    (1, '2026-11-20 07:26:00'),
    (14, '2026-11-20 07:26:00'),
    (7, '2026-11-20 07:31:00'),
    (20, '2026-11-20 08:37:00'),
    (6, '2026-11-20 09:07:00'),
    (9, '2026-11-20 15:06:00'),
    (3, '2026-11-20 16:46:00'),
    (13, '2026-11-20 17:28:00'),
    (15, '2026-11-20 19:43:00'),
    (4, '2026-11-20 19:49:00'),
    (7, '2026-11-21 07:43:00'),
    (14, '2026-11-21 07:52:00'),
    (20, '2026-11-21 08:33:00'),
    (11, '2026-11-21 08:41:00'),
    (2, '2026-11-21 08:48:00'),
    (13, '2026-11-21 17:32:00'),
    (4, '2026-11-21 18:01:00'),
    (8, '2026-11-23 05:41:00'),
    (20, '2026-11-23 06:20:00'),
    (1, '2026-11-23 08:27:00'),
    (6, '2026-11-23 12:31:00'),
    (3, '2026-11-23 17:21:00'),
    (4, '2026-11-23 18:17:00'),
    (19, '2026-11-23 18:34:00'),
    (17, '2026-11-23 18:52:00'),
    (13, '2026-11-23 20:24:00'),
    (13, '2026-11-24 05:31:00'),
    (4, '2026-11-24 05:34:00'),
    (15, '2026-11-24 05:40:00'),
    (3, '2026-11-24 07:23:00'),
    (14, '2026-11-24 07:51:00'),
    (20, '2026-11-24 17:19:00'),
    (7, '2026-11-24 18:45:00'),
    (8, '2026-11-24 20:12:00'),
    (17, '2026-11-24 20:20:00'),
    (1, '2026-11-24 20:47:00'),
    (3, '2026-11-25 07:08:00'),
    (14, '2026-11-25 08:04:00'),
    (4, '2026-11-25 08:24:00'),
    (13, '2026-11-25 17:37:00'),
    (11, '2026-11-25 17:39:00'),
    (16, '2026-11-25 17:47:00'),
    (7, '2026-11-25 17:49:00'),
    (2, '2026-11-25 17:54:00'),
    (15, '2026-11-25 18:30:00'),
    (17, '2026-11-25 19:13:00'),
    (1, '2026-11-26 05:41:00'),
    (2, '2026-11-26 05:50:00'),
    (20, '2026-11-26 07:22:00'),
    (4, '2026-11-26 17:07:00'),
    (3, '2026-11-26 17:35:00'),
    (11, '2026-11-26 19:10:00');

INSERT INTO asistencias (socio_id, fecha_hora_entrada) VALUES
    (13, '2026-11-26 19:22:00'),
    (14, '2026-11-27 06:34:00'),
    (17, '2026-11-27 06:35:00'),
    (13, '2026-11-27 06:37:00'),
    (19, '2026-11-27 06:39:00'),
    (3, '2026-11-27 16:49:00'),
    (2, '2026-11-27 17:15:00'),
    (7, '2026-11-27 17:26:00'),
    (15, '2026-11-27 17:44:00'),
    (16, '2026-11-27 19:11:00'),
    (1, '2026-11-27 19:27:00'),
    (11, '2026-11-27 19:42:00');

INSERT INTO rutinas (socio_id, entrenador_id, nombre, objetivo, fecha_inicio, fecha_fin, estado) VALUES
    (1, 3, 'Adaptación inicial', 'Acondicionamiento general', '2026-09-07', '2026-10-31', 'Finalizada'),
    (1, 3, 'Plan de fuerza', 'Fuerza', '2026-11-02', '2026-12-27', 'Activa'),
    (2, 4, 'Adaptación inicial', 'Acondicionamiento general', '2026-09-07', '2026-10-31', 'Finalizada'),
    (2, 4, 'Plan de resistencia', 'Resistencia', '2026-11-02', '2026-12-27', 'Activa'),
    (3, 4, 'Plan de pérdida de grasa', 'Pérdida de grasa', '2026-11-02', '2026-12-27', 'Activa'),
    (4, 3, 'Plan de hipertrofia', 'Hipertrofia', '2026-11-02', '2026-12-27', 'Activa'),
    (6, 4, 'Plan de hipertrofia', 'Hipertrofia', '2026-11-02', '2026-12-27', 'Activa');

INSERT INTO rutina_ejercicios (rutina_id, ejercicio_id, dia_semana, series, repeticiones, peso_kg, orden, notas) VALUES
    (1, 2, 1, 4, 15, 30.00, 1, NULL),
    (1, 3, 1, 4, 12, 60.00, 2, NULL),
    (1, 22, 1, 3, 8, 10.00, 3, NULL),
    (1, 21, 1, 3, 8, 15.00, 4, NULL),
    (1, 24, 1, 3, 8, NULL, 5, NULL),
    (1, 6, 3, 4, 12, 25.00, 1, NULL),
    (1, 5, 3, 4, 15, 12.50, 2, NULL),
    (1, 19, 3, 4, 15, 15.00, 3, NULL),
    (1, 20, 3, 4, 10, 10.00, 4, NULL),
    (1, 30, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (1, 11, 5, 3, 8, 40.00, 1, NULL),
    (1, 10, 5, 3, 8, 25.00, 2, NULL),
    (1, 17, 5, 3, 15, 40.00, 3, NULL),
    (1, 16, 5, 3, 8, 12.50, 4, NULL),
    (1, 27, 5, 3, 10, NULL, 5, NULL),
    (2, 1, 1, 4, 15, 40.00, 1, NULL),
    (2, 3, 1, 3, 10, 10.00, 2, NULL),
    (2, 22, 1, 3, 10, 60.00, 3, NULL),
    (2, 21, 1, 3, 12, 10.00, 4, NULL),
    (2, 26, 1, 3, 8, NULL, 5, NULL),
    (2, 7, 3, 4, 15, 40.00, 1, NULL),
    (2, 6, 3, 3, 10, 40.00, 2, NULL),
    (2, 20, 3, 4, 8, 20.00, 3, NULL),
    (2, 19, 3, 3, 8, 25.00, 4, NULL),
    (2, 30, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (2, 14, 5, 3, 10, 15.00, 1, NULL),
    (2, 10, 5, 4, 10, 15.00, 2, NULL),
    (2, 17, 5, 4, 10, 20.00, 3, NULL),
    (2, 16, 5, 3, 12, 12.50, 4, NULL),
    (2, 27, 5, 3, 10, NULL, 5, NULL),
    (3, 3, 1, 3, 12, 25.00, 1, NULL),
    (3, 4, 1, 3, 8, 25.00, 2, NULL),
    (3, 21, 1, 3, 12, 50.00, 3, NULL),
    (3, 22, 1, 4, 10, 12.50, 4, NULL),
    (3, 23, 1, 3, 12, NULL, 5, NULL),
    (3, 8, 3, 4, 8, 30.00, 1, NULL),
    (3, 7, 3, 3, 8, 30.00, 2, NULL),
    (3, 20, 3, 3, 8, 12.50, 3, NULL),
    (3, 19, 3, 3, 15, 60.00, 4, NULL),
    (3, 30, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (3, 14, 5, 4, 12, 10.00, 1, NULL),
    (3, 10, 5, 3, 12, 40.00, 2, NULL),
    (3, 17, 5, 3, 15, 12.50, 3, NULL),
    (3, 16, 5, 3, 10, 12.50, 4, NULL),
    (3, 27, 5, 4, 12, NULL, 5, NULL),
    (4, 3, 1, 4, 12, 12.50, 1, NULL),
    (4, 2, 1, 4, 15, 10.00, 2, NULL),
    (4, 21, 1, 3, 10, 25.00, 3, NULL),
    (4, 22, 1, 3, 12, 12.50, 4, NULL),
    (4, 23, 1, 3, 15, NULL, 5, NULL),
    (4, 5, 3, 4, 15, 60.00, 1, NULL),
    (4, 8, 3, 4, 10, 10.00, 2, NULL),
    (4, 20, 3, 4, 8, 60.00, 3, NULL),
    (4, 19, 3, 3, 12, 20.00, 4, NULL),
    (4, 30, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (4, 14, 5, 3, 8, 40.00, 1, NULL),
    (4, 9, 5, 4, 10, 10.00, 2, NULL),
    (4, 16, 5, 4, 15, 60.00, 3, NULL),
    (4, 18, 5, 4, 10, 10.00, 4, NULL),
    (4, 27, 5, 4, 8, NULL, 5, NULL);

INSERT INTO rutina_ejercicios (rutina_id, ejercicio_id, dia_semana, series, repeticiones, peso_kg, orden, notas) VALUES
    (5, 4, 1, 4, 8, 30.00, 1, NULL),
    (5, 2, 1, 3, 12, 50.00, 2, NULL),
    (5, 22, 1, 4, 10, 20.00, 3, NULL),
    (5, 21, 1, 4, 12, 40.00, 4, NULL),
    (5, 24, 1, 3, 8, NULL, 5, NULL),
    (5, 5, 3, 3, 15, 30.00, 1, NULL),
    (5, 8, 3, 3, 8, 50.00, 2, NULL),
    (5, 19, 3, 3, 12, 20.00, 3, NULL),
    (5, 20, 3, 4, 8, 10.00, 4, NULL),
    (5, 29, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (5, 12, 5, 4, 8, 50.00, 1, NULL),
    (5, 10, 5, 3, 10, 25.00, 2, NULL),
    (5, 18, 5, 4, 8, 25.00, 3, NULL),
    (5, 17, 5, 4, 10, 20.00, 4, NULL),
    (5, 27, 5, 3, 8, NULL, 5, NULL),
    (6, 2, 1, 3, 8, 15.00, 1, NULL),
    (6, 3, 1, 4, 12, 25.00, 2, NULL),
    (6, 21, 1, 4, 12, 20.00, 3, NULL),
    (6, 22, 1, 4, 8, 40.00, 4, NULL),
    (6, 26, 1, 3, 10, NULL, 5, NULL),
    (6, 6, 3, 4, 12, 40.00, 1, NULL),
    (6, 8, 3, 4, 12, 12.50, 2, NULL),
    (6, 20, 3, 4, 12, 20.00, 3, NULL),
    (6, 19, 3, 3, 8, 10.00, 4, NULL),
    (6, 30, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (6, 15, 5, 3, 12, 50.00, 1, NULL),
    (6, 12, 5, 4, 12, 10.00, 2, NULL),
    (6, 18, 5, 3, 10, 10.00, 3, NULL),
    (6, 16, 5, 3, 12, 30.00, 4, NULL),
    (6, 28, 5, 3, 12, NULL, 5, NULL),
    (7, 2, 1, 4, 12, 10.00, 1, NULL),
    (7, 3, 1, 4, 15, 50.00, 2, NULL),
    (7, 21, 1, 4, 8, 30.00, 3, NULL),
    (7, 22, 1, 3, 12, 20.00, 4, NULL),
    (7, 23, 1, 4, 15, NULL, 5, NULL),
    (7, 7, 3, 3, 8, 20.00, 1, NULL),
    (7, 8, 3, 4, 8, 50.00, 2, NULL),
    (7, 20, 3, 3, 10, 60.00, 3, NULL),
    (7, 19, 3, 3, 12, 40.00, 4, NULL),
    (7, 29, 3, 1, 20, NULL, 5, 'Minutos a ritmo moderado'),
    (7, 10, 5, 3, 12, 30.00, 1, NULL),
    (7, 12, 5, 4, 15, 15.00, 2, NULL),
    (7, 18, 5, 4, 15, 15.00, 3, NULL),
    (7, 17, 5, 3, 10, 10.00, 4, NULL),
    (7, 28, 5, 3, 15, NULL, 5, NULL);

