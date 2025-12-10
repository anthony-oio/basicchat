#!/bin/bash

# Secure Messenger Service Installation Script
# This script installs and enables systemd services for automatic startup

echo "========================================="
echo "Secure Messenger Service Installer"
echo "========================================="
echo ""

# Check if running with sudo
if [ "$EUID" -ne 0 ]; then
    echo "This script needs sudo privileges. Rerunning with sudo..."
    sudo "$0" "$@"
    exit $?
fi

echo "Installing systemd service files..."

# Copy service files
cp /tmp/basicchat-backend.service /etc/systemd/system/
cp /tmp/basicchat-frontend.service /etc/systemd/system/

echo "✓ Service files copied"

# Reload systemd
echo ""
echo "Reloading systemd daemon..."
systemctl daemon-reload
echo "✓ Systemd reloaded"

# Enable services
echo ""
echo "Enabling services to start on boot..."
systemctl enable basicchat-backend.service
systemctl enable basicchat-frontend.service
echo "✓ Services enabled"

# Stop any existing background processes
echo ""
echo "Stopping any existing processes..."
pkill -f "node.*server.js" 2>/dev/null
pkill -f "npm.*start" 2>/dev/null
sleep 2

# Start services
echo ""
echo "Starting services..."
systemctl start basicchat-backend.service
systemctl start basicchat-frontend.service
echo "✓ Services started"

# Wait a moment for services to start
sleep 2

# Check status
echo ""
echo "========================================="
echo "Service Status:"
echo "========================================="
echo ""
echo "Backend:"
systemctl status basicchat-backend.service --no-pager -l
echo ""
echo "Frontend:"
systemctl status basicchat-frontend.service --no-pager -l

echo ""
echo "========================================="
echo "Installation Complete!"
echo "========================================="
echo ""
echo "The services are now running and will start automatically on boot."
echo ""
echo "Useful commands:"
echo "  View backend logs:  sudo journalctl -u basicchat-backend -f"
echo "  View frontend logs: sudo journalctl -u basicchat-frontend -f"
echo "  Restart backend:    sudo systemctl restart basicchat-backend"
echo "  Restart frontend:   sudo systemctl restart basicchat-frontend"
echo "  Stop backend:       sudo systemctl stop basicchat-backend"
echo "  Stop frontend:      sudo systemctl stop basicchat-frontend"
echo ""
