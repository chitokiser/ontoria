Q1K3 효과음/음악 교체 방법
------------------------------------------------
이 폴더에 mp3/ogg 파일을 넣고 manifest.json 에 "이름": "파일명" 을 적으면
합성음 대신 그 파일이 재생됩니다. 적지 않은 소리는 원래 합성음 그대로입니다.

예시 manifest.json:
{
  "bgm": "bgm.mp3",
  "shotgun_shoot": "shotgun.mp3",
  "grenade_explode": "boom.ogg"
}

사용 가능한 이름:
bgm (배경음악)
shotgun_shoot, shotgun_reload, nailgun_shoot, nailgun_hit,
grenade_shoot, grenade_bounce, grenade_explode, plasma_shoot,
enemy_hit, enemy_gib, hound_attack, hurt, pickup, no_ammo

※ 직접 만든 소리나 상업 이용 가능한 라이선스(CC0 등)의 파일만 사용하세요.
