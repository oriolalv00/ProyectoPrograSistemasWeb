USE db_construction_service;

INSERT IGNORE INTO rol (id_rol, nombre) VALUES
(1, 'ADMINISTRADOR'),
(2, 'INGENIERO_RESIDENTE'),
(3, 'CLIENTE');

INSERT IGNORE INTO cuenta_bancaria (id_cuenta, nombre_banco, numero_cuenta, is_activa) VALUES
(1, 'BBVA México', '0119845632', TRUE),
(2, 'Banorte', '0845123987', TRUE);