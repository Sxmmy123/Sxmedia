# Sxmedia

[Ver Sxmedia](https://sxmmy123.github.io/Sxmedia/)

Una sala de cine para el navegador con cuatro cortos animados de muestra. Cada corto dura doce segundos y se reproduce sin sonido. Puedes instalar la aplicación, compartir un corto y guardar favoritos en el dispositivo.

## Publicación

GitHub Pages sirve los archivos de la raíz de la rama `main`. Todas las rutas son relativas al proyecto. Para probarlo en tu equipo, utiliza un servidor HTTP local.

## Biblioteca privada

Las cuentas, la administración y las películas permanecen en el servidor privado. La página solo ofrece el acceso si el propietario configura un servidor HTTPS operativo y protegido. En el archivo público `servidor.json`, el campo `url` admite el origen HTTPS sin parámetros. El campo `caduca` admite una fecha ISO con zona horaria o `null` para una dirección estable. Deja ambos valores en `null` mientras el acceso esté desactivado.

Comparte las invitaciones de corta duración directamente con sus destinatarios. Mantén las contraseñas, los códigos de acceso, los datos de usuarios y los archivos privados fuera del repositorio. La autorización y la caducidad de las sesiones se controlan en el servidor.
