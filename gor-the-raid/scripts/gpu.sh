#!/bin/bash
# gpu.sh <command>: runs a command on the NVIDIA card. If the kernel module and the system libraries differ (update without restart), it uses the matching libraries of the flatpak runtime, only for this one process.
V=$(sed -n 's/.*Module  \([0-9.]*\) .*/\1/p' /proc/driver/nvidia/version); F=/var/lib/flatpak/runtime/org.freedesktop.Platform.GL.nvidia-${V//./-}/x86_64/1.4/active/files
if [ ! -e /usr/lib/x86_64-linux-gnu/libnvidia-glcore.so.$V ] && [ -d $F ]; then export LD_LIBRARY_PATH=$F/lib VK_ICD_FILENAMES=$F/vulkan/icd.d/nvidia_icd.json __EGL_VENDOR_LIBRARY_FILENAMES=$F/glvnd/egl_vendor.d/10_nvidia.json; else export VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/nvidia_icd.json; fi
export __NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia; exec "$@"
