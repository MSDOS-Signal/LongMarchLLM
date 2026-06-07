const { app, nativeImage } = require('electron');
app.whenReady().then(() => {
  const ico = nativeImage.createFromPath(__dirname + '/build/icon.ico');
  const png = nativeImage.createFromPath(__dirname + '/build/icon.png');
  console.log('ICO empty:', ico.isEmpty());
  console.log('PNG empty:', png.isEmpty());
  app.quit();
});