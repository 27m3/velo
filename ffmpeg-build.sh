#!/bin/bash
# Builds engine/bin/ffmpeg.exe: FFmpeg with only what Velo and yt-dlp ask of it, from the official source.
# Needs Visual Studio's C++ compiler, and in _tools/small/dl: ffmpeg-9.1.tar.xz (ffmpeg.org), lame-3.100.tar.gz, make-4.4.1.zip (SourceForge), nasm-2.16.03-win64.zip (nasm.us),
# zlib-1.4.tar.xz (github.com/madler/zlib), libxml2-2.15.4.tar.xz (download.gnome.org)
# The path of the work folder ends up inside the program: use one that names nobody, such as /e/velo-ff
# usage: ffmpeg.sh <work folder, no spaces in its path> [configure|make]      (never edit this file while it runs)
set -e
R=$(cd "$(dirname "$0")/.." && pwd); W=$1; step=${2:-all}; D="$R/_tools/small/dl"; mkdir -p "$W"; cd "$W"
for v in "/c/Program Files (x86)/Microsoft Visual Studio/18/BuildTools" "/c/Program Files/Microsoft Visual Studio/2022/Preview"; do VC="$v/VC/Auxiliary/Build/vcvars64.bat"; [ -f "$VC" ] && break; done
printf '@call "%s" >nul\r\n@set\r\n' "$(cygpath -w "$VC")" > env.bat
while IFS='=' read -r k v; do v=${v%$'\r'}; case ${k^^} in INCLUDE|LIB) export "${k^^}=$v";; PATH) VP=$(cygpath -p "$v");; esac; done < <(cmd //c ".\\env.bat")
[ -d tools ] || { mkdir tools; unzip -qoj "$D/make-4.4.1.zip" bin/make.exe -d tools; unzip -qoj "$D/nasm-2.16.03-win64.zip" "*/nasm.exe" -d tools; }
export PATH="$W/tools:$VP:/usr/bin:$PATH"; hash -r; export MSYS_NO_PATHCONV=
[ -d ff ] || { mkdir ff lame; tar xf "$D/ffmpeg-9.1.tar.xz" -C ff --strip-components=1; tar xf "$D/lame-3.100.tar.gz" -C lame --strip-components=1;
  # changed for Velo: https through Windows also speaks TLS 1.3
  patch -p1 -d ff <<'PATCH'
--- a/libavformat/tls_schannel.c
+++ b/libavformat/tls_schannel.c
@@ -32,7 +32,9 @@
 #include "tls.h"
 
 #define SECURITY_WIN32
+#define SCHANNEL_USE_BLACKLISTS
 #include <windows.h>
+#include <winternl.h>
 #include <security.h>
 #include <schnlsp.h>
 #include <sddl.h>
@@ -1176,11 +1178,25 @@
 #endif
     }
 
-    /* Get credential handle */
-    sspi_ret = AcquireCredentialsHandle(NULL, (TCHAR *)UNISP_NAME,
-                                        s->listen ? SECPKG_CRED_INBOUND : SECPKG_CRED_OUTBOUND,
-                                        NULL, &schannel_cred, NULL, NULL, &c->cred_handle,
-                                        &c->cred_timestamp);
+    /* Get credential handle. TLS 1.3 needs the newer structure, which Windows knows since 10 1809. */
+    sspi_ret = SEC_E_UNKNOWN_CREDENTIALS;
+#ifdef SCH_CREDENTIALS_VERSION
+    if (!s->listen && !s->is_dtls) {
+        SCH_CREDENTIALS sch_cred = { 0 };
+        sch_cred.dwVersion = SCH_CREDENTIALS_VERSION;
+        sch_cred.cCreds    = schannel_cred.cCreds;
+        sch_cred.paCred    = schannel_cred.paCred;
+        sch_cred.dwFlags   = schannel_cred.dwFlags;
+        sspi_ret = AcquireCredentialsHandle(NULL, (TCHAR *)UNISP_NAME, SECPKG_CRED_OUTBOUND,
+                                            NULL, &sch_cred, NULL, NULL, &c->cred_handle,
+                                            &c->cred_timestamp);
+    }
+#endif
+    if (sspi_ret != SEC_E_OK)
+        sspi_ret = AcquireCredentialsHandle(NULL, (TCHAR *)UNISP_NAME,
+                                            s->listen ? SECPKG_CRED_INBOUND : SECPKG_CRED_OUTBOUND,
+                                            NULL, &schannel_cred, NULL, NULL, &c->cred_handle,
+                                            &c->cred_timestamp);
     if (sspi_ret != SEC_E_OK) {
         av_log(h, AV_LOG_ERROR, "Unable to acquire security credentials (0x%lx)\n", sspi_ret);
         ret = AVERROR_UNKNOWN;
@@ -1319,12 +1335,7 @@
                 c->enc_buf_offset = 0;
 
             if (sspi_ret == SEC_I_RENEGOTIATE) {
-                if (c->enc_buf_offset) {
-                    av_log(h, AV_LOG_ERROR, "Cannot renegotiate, encrypted data buffer not empty\n");
-                    ret = AVERROR_UNKNOWN;
-                    goto cleanup;
-                }
-
+                /* TLS 1.3: what is left in the buffer (a session ticket, a new key) is for the handshake */
                 av_log(h, AV_LOG_VERBOSE, "Re-negotiating security context\n");
                 ret = tls_handshake_loop(h, 0);
                 if (ret < 0) {
PATCH
  # a virus scanner may still hold the last test program: then link again, or configure would silently leave a part out
  printf '#!/bin/sh\nL=$(dirname "$(command -v cl)")/link\nfor n in 1 2 3 4 5 6 7 8; do o=$("$L" $@ 2>&1); r=$?; case $o in *LNK1104*test.exe*) sleep .4;; *) break;; esac; done\necho "$o"; exit $r\n' > ff/compat/windows/mslink
}
if [ ! -f mp3lame.lib ]; then                       # LAME: only the encoder
  cp lame/configMS.h lame/config.h; mkdir -p o lame/include/lame; cp lame/include/lame.h lame/include/lame/
  (cd o && cl -nologo -c -O2 -MT -MP -W0 -GS- -Gw -Gy -DHAVE_CONFIG_H -DNDEBUG -D_CRT_SECURE_NO_WARNINGS -I../lame -I../lame/include -I../lame/libmp3lame -I../lame/mpglib ../lame/libmp3lame/*.c ../lame/libmp3lame/vector/*.c)
  lib -nologo -out:mp3lame.lib o/*.obj
fi
if [ ! -f zlib.lib ]; then                         # zlib: compressed tracks in MKV, old MOV headers, compressed answers of a server
  mkdir -p z oz; tar xf "$D/zlib-1.4.tar.xz" -C z --strip-components=1
  (cd oz && cl -nologo -c -O2 -MT -MP -W0 -Gw -Gy -DNDEBUG -D_CRT_SECURE_NO_WARNINGS -D_CRT_NONSTDC_NO_DEPRECATE -I../z ../z/{adler32,compress,crc32,deflate,inffast,inflate,inftrees,trees,uncompr,zutil}.c)
  lib -nologo -out:zlib.lib oz/*.obj
fi
if [ ! -f xml2.lib ]; then                         # libxml2: only reading and changing a tree in memory, for the manifests of DASH streams
  mkdir -p x ox pk inc; tar xf "$D/libxml2-2.15.4.tar.xz" -C x --strip-components=1; : > x/config.h
  sed -E 's/@VERSION@/2.15.4/;s/@LIBXML_VERSION_NUMBER@/21504/g;s/@LIBXML_VERSION_EXTRA@//;s/@WITH_(THREADS|OUTPUT|SAX1|ISO8859X)@/1/;s/@WITH_[A-Z0-9_]+@/0/;s/@MODULE_EXTENSION@//' x/include/libxml/xmlversion.h.in > x/include/libxml/xmlversion.h
  (cd ox && cl -nologo -c -O2 -MT -MP -W0 -Gw -Gy -DNDEBUG -DLIBXML_STATIC -DHAVE_WIN32_THREADS -DHAVE_STDINT_H -D_CRT_SECURE_NO_WARNINGS -D_CRT_NONSTDC_NO_DEPRECATE -I../x -I../x/include ../x/{buf,chvalid,dict,encoding,entities,error,globals,hash,list,parser,parserInternals,SAX2,threads,tree,uri,valid,xmlIO,xmlmemory,xmlsave,xmlstring}.c)
  lib -nologo -out:xml2.lib ox/*.obj; mkdir -p inc/libxml2; cp -r x/include/libxml inc/libxml2/
  printf '#!/bin/bash\ncase "$*" in --version) echo 1; exit 0;; *libxml-2.0*) ;; *) exit 1;; esac\nfor a; do case $a in --cflags) echo "-DLIBXML_STATIC -I../inc -I../inc/libxml2";; --libs) echo "xml2.lib bcrypt.lib";; --modversion) echo 2.15.4;; esac; done\nexit 0\n' > pk/pkg-config; chmod +x pk/pkg-config
fi
cd ff
c(){ local IFS=,; echo "$*"; }
if [ $step != make ]; then
./configure --toolchain=msvc --arch=x86_64 --target-os=win64 --disable-everything --disable-autodetect --disable-doc --disable-debug --disable-ffplay --disable-ffprobe --disable-avdevice --disable-swscale \
  --enable-schannel --enable-libmp3lame --enable-zlib --enable-libxml2 --pkg-config=../pk/pkg-config --extra-cflags="-MT -Gw -Gy -I../lame/include -I../z" --extra-ldflags="-OPT:REF -OPT:ICF -LIBPATH:.." --extra-libs="mp3lame.lib" \
  --enable-demuxers --enable-muxers --enable-parsers --enable-bsfs --enable-protocols \
  --enable-decoder=$(c aac aac_latm ac3 eac3 dca mp1 mp1float mp2 mp2float mp3 mp3float mp3adu mp3on4 opus vorbis flac alac ape tta wavpack wmav1 wmav2 wmapro wmalossless wmavoice amrnb amrwb nellymoser speex g723_1 g729 gsm gsm_ms cook ralf ra_144 ra_288 sipr atrac1 atrac3 atrac3p atrac9 truehd mlp qdm2 qdmc qcelp evrc mpc7 mpc8 ilbc g728 shorten tak als s302m imc iac mace3 mace6 on2avc dvaudio metasound twinvq osq qoa rka wavarc aptx aptx_hd sbc dolby_e siren msnsiren dst dsd_lsbf dsd_msbf dsd_lsbf_planar dsd_msbf_planar mp3adufloat mp3on4float acelp_kelvin 'pcm_*' 'adpcm_*') \
  --enable-decoder=$(c h264 hevc vp8 vp9 av1 mpeg4 mpeg1video mpeg2video h263 h263p flv vp6 vp6f vp6a msmpeg4v2 msmpeg4v3 wmv1 wmv2 wmv3 vc1 theora mjpeg png webp gif) \
  --enable-decoder=$(c srt subrip webvtt movtext ass ssa text dvbsub dvdsub pgssub) \
  --enable-encoder=$(c aac libmp3lame flac alac pcm_s16le pcm_s24le pcm_f32le srt subrip webvtt movtext ass ssa text ttml) \
  --enable-filter=$(c aresample aformat anull atrim abuffer abuffersink null trim format asetpts setpts) > configure.txt 2>&1 || { tail -n 5 configure.txt; tail -n 5 ffbuild/config.log; exit 1; }
sed -n '/^External/,$p' configure.txt | cut -c1-160 | tail -30
fi
[ $step = configure ] || { make -j$(nproc) ffmpeg.exe > make.txt 2>&1 || { grep -i "error\|unresolved" make.txt | head -20; exit 1; }; ls -l ffmpeg.exe; }
