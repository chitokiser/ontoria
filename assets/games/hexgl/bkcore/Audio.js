var bkcore = bkcore || {};

bkcore.Audio = {};
bkcore.Audio.sounds = {};
bkcore.Audio.muted = false;

bkcore.Audio.resume = function(){
	if(bkcore.Audio._ctx && bkcore.Audio._ctx.state === 'suspended'){
		bkcore.Audio._ctx.resume().catch(function(){});
	}
};

bkcore.Audio.setMuted = function(m){
	bkcore.Audio.muted = !!m;
	for(var k in bkcore.Audio.sounds){
		var s = bkcore.Audio.sounds[k];
		if(s && s.gainNode) s.gainNode.gain.value = bkcore.Audio.muted ? 0 : (s._vol != null ? s._vol : 1);
	}
};

bkcore.Audio.init = function(){
	if(window.AudioContext||window.webkitAudioContext){
		bkcore.Audio._ctx = new (window.AudioContext||window.webkitAudioContext)();
		bkcore.Audio._panner = bkcore.Audio._ctx.createPanner();
		bkcore.Audio._panner.connect(bkcore.Audio._ctx.destination);
	}
	else {
		bkcore.Audio._ctx = null;
	}

	bkcore.Audio.posMultipler = 1.5;
};

bkcore.Audio.init();

bkcore.Audio.addSound = function(src, id, loop, callback, usePanner){
	var ctx = bkcore.Audio._ctx;
	var audio = new Audio();
	
	if(ctx){
		var audio = { src: null, gainNode: null, bufferNode: null, loop: loop };
		var xhr = new XMLHttpRequest();
		xhr.responseType = 'arraybuffer';

		xhr.onload = function(){
			ctx.decodeAudioData(xhr.response, function(b){
				// Create Gain Node
				var gainNode = ctx.createGain();

				if(usePanner === true){
					gainNode.connect(bkcore.Audio._panner);
				}
				else {
					gainNode.connect(ctx.destination);
				}

				// Add the audio source
				audio.src = b;

				//Remember the gain node
				audio.gainNode = gainNode;
				
				callback();
			}, function(e){
				console.warn('Audio decode skipped:', src, e);
				callback();
			});
		};
		xhr.onerror = function(){ callback(); };

		xhr.open('GET', src, true);
		xhr.send(null);
	}
	else {
		// Workaround for old Safari
		audio.addEventListener('canplay', function(){
			audio.pause();
			audio.currentTime = 0;

			callback();
		}, false);

		audio.autoplay = true;
		audio.loop = loop;
		audio.src = src;
	}
	
	bkcore.Audio.sounds[id] = audio;
};

bkcore.Audio.play = function(id){
	var ctx = bkcore.Audio._ctx;
	var snd = bkcore.Audio.sounds[id];
	if(!snd) return;

	if(ctx){
		if(!snd.src || !snd.gainNode) return;
		bkcore.Audio.resume();
		var sound = ctx.createBufferSource();
		sound.connect(snd.gainNode);
		sound.buffer = snd.src;
		sound.loop = snd.loop;
		snd._vol = 1;
		snd.gainNode.gain.value = bkcore.Audio.muted ? 0 : 1;
		snd.bufferNode = sound;
		sound.start ? sound.start(0) : sound.noteOn(0);
	}
	else {
		if(snd.currentTime > 0){
			snd.pause();
			snd.currentTime = 0;
		}
		if(!bkcore.Audio.muted) snd.play();
	}
};

bkcore.Audio.stop = function(id){
	var ctx = bkcore.Audio._ctx;
	var snd = bkcore.Audio.sounds[id];
	if(!snd) return;

	if(ctx){
		if(snd.bufferNode !== null){
			try {
				var bufferNode = snd.bufferNode;
				bufferNode.stop ? bufferNode.stop(ctx.currentTime) : bufferNode.noteOff(ctx.currentTime);
			} catch(_) {}
			snd.bufferNode = null;
		}
	}
	else {
		snd.pause();
		snd.currentTime = 0;
	}
};

bkcore.Audio.volume = function(id, volume){
	var ctx = bkcore.Audio._ctx;
	var snd = bkcore.Audio.sounds[id];
	if(!snd) return;

	if(ctx){
		snd._vol = volume;
		if(snd.gainNode) snd.gainNode.gain.value = bkcore.Audio.muted ? 0 : volume;
	}
	else {
		snd.volume = bkcore.Audio.muted ? 0 : volume;
	}
};

bkcore.Audio.setListenerPos = function(vec){
	if(bkcore.Audio._ctx){
		var panner = bkcore.Audio._panner;
		var vec2 = vec.normalize();
		panner.setPosition(
			vec2.x * bkcore.Audio.posMultipler,
			vec2.y * bkcore.Audio.posMultipler,
			vec2.z * bkcore.Audio.posMultipler
		);
	}
};

bkcore.Audio.setListenerVelocity = function(vec){
	if(bkcore.Audio._ctx){
		var panner = bkcore.Audio._panner;
		//panner.setVelocity(vec.x, vec.y, vec.z);
	}
};