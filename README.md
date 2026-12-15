# Sxmedia

[Iniciar sesión](https://sxmmy123.github.io/Sxmedia/) · [Ver cortos de muestra](https://sxmmy123.github.io/Sxmedia/muestras.html)

Sxmedia permite buscar películas, reproducirlas, guardar favoritos y continuar viendo desde una cuenta de espectador. El administrador crea las cuentas en la PC del servidor. La administración se mantiene en esa PC.

El sitio de GitHub Pages contiene el visor, la identidad pública del servidor y cuatro cortos de muestra. El catálogo, las cuentas, las contraseñas y los archivos de video privados permanecen en la PC. La aplicación comprueba la identidad del servidor antes de enviar el inicio de sesión. Las claves de sesión se conservan en memoria. Cuando se cierra o recarga la página hay que volver a iniciar sesión.

El visor necesita un navegador actualizado con soporte para service workers. Si la página indica modo local, el servidor solo está disponible en la PC de origen. Para ver contenido desde otra red se necesita una dirección HTTPS activa configurada en servidor.json. El archivo solo admite una dirección pública sin contraseñas o códigos de acceso. La PWA mantiene fuera de su caché el catálogo y las películas protegidas.
