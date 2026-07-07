#!/bin/bash
# Script de instalación de Bitwarden CLI para Steam Deck
# Creado por el plugin Decky Bitwarden Vault

BIN_DIR="/home/deck/.local/bin"
BW_EXEC="$BIN_DIR/bw"

echo "=========================================="
echo " Instalador de Bitwarden CLI"
echo "=========================================="

echo "Preparando el entorno..."
# Creamos la carpeta bin si no existe
mkdir -p "$BIN_DIR"

echo "Descargando la última versión de Bitwarden CLI para Linux..."
# Bitwarden proporciona un enlace permanente a la última versión en formato zip
curl -L -o /tmp/bw-cli.zip "https://vault.bitwarden.com/download/?app=cli&platform=linux"

echo "Descomprimiendo el ejecutable..."
# Extraemos solo el ejecutable 'bw' en la carpeta bin del usuario, sobrescribiendo si ya existe
unzip -o /tmp/bw-cli.zip bw -d "$BIN_DIR"

echo "Aplicando permisos de ejecución..."
chmod +x "$BW_EXEC"

echo "Limpiando archivos temporales..."
rm -f /tmp/bw-cli.zip

echo "----------------------------------------"
echo "¡Bitwarden CLI instalado correctamente!"
echo "Ruta: $BW_EXEC"
echo "Versión instalada:"
"$BW_EXEC" --version
echo "----------------------------------------"
echo "Ya puedes volver al modo Gaming. El plugin debería detectarlo automáticamente."
echo ""
read -p "Presiona Enter para cerrar esta ventana..."
