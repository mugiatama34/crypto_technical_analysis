#!/usr/bin/env bash
# Fi sunucu kurulumu (Ubuntu 24.04, root; Hexa'nın Caddy'siyle aynı alan adında, ayrı gizli yolda). Yeniden çalıştırmak güvenlidir:
# gizli adres, bildirim anahtarı, abonelikler ve takip listesi korunur.   FI_ALAN=ornek.com bash kur.sh
set -euo pipefail
trap 'echo "HATA: kur.sh $LINENO. satırda durdu." >&2' ERR
NODE=v22.24.0
DEPO_URL=https://github.com/mugiatama34/crypto_technical_analysis.git
DAL=claude/awesome-heisenberg-mmuyod
K=/opt/fi; A=/etc/fi
[ "$(id -u)" = 0 ] || { echo "root ile çalıştır."; exit 1; }

echo "== Node $NODE"
if [ "$("$K/node/bin/node" -v 2>/dev/null || true)" != "$NODE" ]; then
  case "$(uname -m)" in x86_64) M=x64 ;; aarch64) M=arm64 ;; *) echo "desteklenmeyen işlemci"; exit 1 ;; esac
  T="$(mktemp -d)"; D="node-$NODE-linux-$M"
  curl -fsSL "https://nodejs.org/dist/$NODE/$D.tar.xz" -o "$T/$D.tar.xz"
  curl -fsSL "https://nodejs.org/dist/$NODE/SHASUMS256.txt" | grep " $D.tar.xz\$" > "$T/toplam"
  (cd "$T" && sha256sum -c --quiet toplam)
  mkdir -p "$K"; rm -rf "$K/node.yeni"; mkdir "$K/node.yeni"; tar -xJf "$T/$D.tar.xz" -C "$K/node.yeni" --strip-components=1 --no-same-owner
  rm -rf "$K/node"; mv "$K/node.yeni" "$K/node"; rm -rf "$T"
fi

echo "== Kod"
command -v git >/dev/null || apt-get install -yq git
id fi >/dev/null 2>&1 || useradd --system --home-dir /var/lib/fi --no-create-home --shell /usr/sbin/nologin fi
[ -d "$K/depo/.git" ] || git clone -q --depth 1 --branch "$DAL" "$DEPO_URL" "$K/depo"
cat > /usr/local/bin/fi-cek <<SON
#!/usr/bin/env bash
# Sayfaları ve botun yayınladığı kayıtları (docs/) GitHub'dan tazeler; çalışan servisi yeniden başlatmaz (o: phi guncelle).
set -euo pipefail
cd $K/depo
git fetch -q --depth 1 origin $DAL
git reset -q --hard FETCH_HEAD
SON
chmod 755 /usr/local/bin/fi-cek; fi-cek

echo "== Ayar"
install -d -m 750 -o root -g fi "$A"
oku() { [ ! -f "$A/ayar.env" ] || sed -n "s/^$1=//p" "$A/ayar.env"; }
FI_ALAN="${FI_ALAN:-$(oku FI_ALAN)}"; GIZLI="$(oku FI_GIZLI)"; [ -n "$GIZLI" ] || GIZLI="$(openssl rand -hex 16)"
[[ "$FI_ALAN" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || { echo "Alan adı gerekli: FI_ALAN=ornek.com bash kur.sh"; exit 1; }
(umask 077; printf '%s\n' "FI_ALAN=$FI_ALAN" "FI_GIZLI=$GIZLI" "FI_ILETISIM=https://$FI_ALAN" "FI_PORT=8792" "FI_DEPO=/var/lib/fi" > "$A/ayar.env")

echo "== Servisler"
cat > /etc/systemd/system/fi.service <<SON
[Unit]
Description=Fi: canli fiyat takibi ve telefon bildirimi (yalniz 127.0.0.1)
Wants=network-online.target
After=network-online.target

[Service]
User=fi
Group=fi
EnvironmentFile=$A/ayar.env
ExecStart=$K/node/bin/node $K/depo/sunucu/servis.mjs
Restart=always
RestartSec=5
UMask=0077
StateDirectory=fi
StateDirectoryMode=0700
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=800M

[Install]
WantedBy=multi-user.target
SON
# Başka kişiler için aynı servis, ayrı veri ve ayrı ayar (sunucu/kisi.sh)
sed -e 's|^Description=.*|Description=Fi: %i icin ayri kopya (yalniz 127.0.0.1)|' -e "s|^EnvironmentFile=.*|EnvironmentFile=$A/kisi/%i.env|" -e 's|^StateDirectory=.*|StateDirectory=fi-kisi/%i|' /etc/systemd/system/fi.service > /etc/systemd/system/fi@.service
install -d -m 700 "$A/kisi"; install -m 755 "$K/depo/sunucu/kisi.sh" /usr/local/bin/fi-kisi
printf '%s\n' '[Unit]' 'Description=Fi: sayfalari tazele' 'Wants=network-online.target' 'After=network-online.target' '' '[Service]' 'Type=oneshot' 'ExecStart=/usr/local/bin/fi-cek' 'TimeoutStartSec=3min' > /etc/systemd/system/fi-cek.service
printf '%s\n' '[Unit]' 'Description=Fi: sayfalari 5 dakikada bir tazele' '' '[Timer]' 'OnCalendar=*:2/5' 'AccuracySec=10s' '' '[Install]' 'WantedBy=timers.target' > /etc/systemd/system/fi-cek.timer
cat > /usr/local/bin/phi <<SON
#!/usr/bin/env bash
# Fi kısa komutları: phi adres | durum | dene | gunluk [satır] | guncelle | kisi | coinler [BTC ETH … | -]
set -euo pipefail
. $A/ayar.env
U=http://127.0.0.1:\$FI_PORT/api
case "\${1:-}" in
  adres)    echo "https://\$FI_ALAN/\$FI_GIZLI/" ;;
  durum)    echo "servis: \$(systemctl is-active fi), tazeleme: \$(systemctl show -P Result fi-cek)"; curl -fsS "\$U/durum"; echo ;;
  dene)     curl -fsS -X POST -H 'Content-Type: application/json' -d '{}' "\$U/dene"; echo ;;
  gunluk)   journalctl -u fi -u fi-cek --no-pager -n "\${2:-60}" ;;
  guncelle) fi-cek && install -m 755 $K/depo/sunucu/kisi.sh /usr/local/bin/fi-kisi && systemctl restart fi "fi@*" && echo "Güncellendi." ;;
  coinler)  shift   # hacim sırasına bakılmadan taranacak coinler; "-" listeyi boşaltır
            if [ \$# -gt 0 ]; then L=""; [ "\$1" = - ] || L="\$(printf '"%s",' "\$@")"; curl -fsS -X POST -H 'Content-Type: application/json' -d "{\"coinler\":[\${L%,}]}" "\$U/ayar"; else curl -fsS "\$U/ayar"; fi; echo ;;
  kisi)     shift; exec fi-kisi "\$@" ;;
  *)        echo "Kullanım: phi adres | durum | dene | gunluk [satır] | guncelle | kisi | coinler"; exit 1 ;;
esac
SON
chmod 755 /usr/local/bin/phi; rm -f /usr/local/bin/fi   # "fi" kabukta ayrılmış sözcük
systemctl daemon-reload
systemctl enable -q fi.service fi-cek.timer; systemctl restart fi.service fi-cek.timer

echo "== Web"
install -d -m 750 -o root -g caddy /etc/caddy/ek
cat > /etc/caddy/ek/fi.caddy <<SON
redir /$GIZLI /$GIZLI/ 308
handle_path /$GIZLI/* {
	handle /api/* {
		request_body {
			max_size 2MB
		}
		reverse_proxy 127.0.0.1:8792
	}
	@gizli path /.* /*/.*
	handle @gizli {
		respond 404
	}
	handle {
		root * $K/depo
		header Cache-Control no-cache
		file_server
	}
}
SON
chown root:caddy /etc/caddy/ek/fi.caddy; chmod 640 /etc/caddy/ek/fi.caddy
if ! grep -q 'import /etc/caddy/ek/\*.caddy' /etc/caddy/Caddyfile; then
  cp -p /etc/caddy/Caddyfile /etc/caddy/Caddyfile.fi-oncesi
  sed -i 's|^\t# Gizli adresi bilmeyen.*|\timport /etc/caddy/ek/*.caddy\n\n&|' /etc/caddy/Caddyfile
  grep -q 'import /etc/caddy/ek/\*.caddy' /etc/caddy/Caddyfile || { echo "Caddyfile'a import satırı eklenemedi"; exit 1; }
fi
if ! caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile >/dev/null 2>/tmp/fi-caddy.log; then
  cat /tmp/fi-caddy.log; [ ! -f /etc/caddy/Caddyfile.fi-oncesi ] || cp -p /etc/caddy/Caddyfile.fi-oncesi /etc/caddy/Caddyfile; exit 1
fi
systemctl reload caddy
echo "Kurulum bitti. Adres (gizli): phi adres   Durum: phi durum   Deneme: phi dene"
