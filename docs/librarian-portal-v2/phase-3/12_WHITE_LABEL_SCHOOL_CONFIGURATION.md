# School application configuration

Keep the existing Android package, school lock, assets and school portal host from the school build configuration. The native QA package can use a separate application ID for emulator installation alongside an existing school app. A local debug build with an embedded JavaScript bundle accepts the isolated endpoint through build environment settings.

The iPhone install identity comes from the existing school release manifest and icons. Local source and configuration checks cannot establish which release or device installation is active.
