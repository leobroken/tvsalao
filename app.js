import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBoZ-MT_xyvnuV_-JEA9BP@vqpv-AgMJ3o",
    authDomain: "tv-salao-359c2.firebaseapp.com",
    projectId: "tv-salao-359c2",
    storageBucket: "tv-salao-359c2.firebasestorage.app",
    messagingSenderId: "675609854274",
    appId: "1:675609854274:web:c81a874cc6399ddb0848db"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const docRef = doc(db, "configuracoes", "tv_salao");

let dadosGlobais = {
    bibliotecaProps: [{ id: "jfKfPfyJRdk", nome: "Propaganda Padrão", comSom: false }],
    sequenciaProps: [{ id: "jfKfPfyJRdk", nome: "Propaganda Padrão", comSom: false }],
    volumeProp: 100
};

let playerProp = null;
let indicePropAtual = 0;
let wakeLock = null;

async function solicitarWakeLock() {
    try {
        if ('wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
        }
    } catch (err) {
        console.error(`Erro ao ativar Wake Lock: ${err.name}, ${err.message}`);
    }
}

document.addEventListener('visibilitychange', async () => {
    const viewTv = document.getElementById('view-tv');
    if (wakeLock !== null && document.visibilityState === 'visible' && viewTv && !viewTv.classList.contains('hidden')) {
        await solicitarWakeLock();
    }
});

onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
        dadosGlobais = {
            ...dadosGlobais,
            ...docSnap.data()
        };
        renderizarPainel();
        aplicarVolumeEAudioAtual();
    } else {
        salvarNoFirebase(dadosGlobais);
    }
});

async function salvarNoFirebase(dados) {
    try {
        await setDoc(docRef, dados, { merge: true });
    } catch (e) {
        console.error("Erro ao salvar no Firestore: ", e);
    }
}

window.alterarVolumeProp = function(valor) {
    dadosGlobais.volumeProp = parseInt(valor);
    const label = document.getElementById('label-vol-prop');
    if (label) label.innerText = `${valor}%`;
    salvarNoFirebase(dadosGlobais);
    aplicarVolumeEAudioAtual();
};

function aplicarVolumeEAudioAtual() {
    if (!dadosGlobais.sequenciaProps || dadosGlobais.sequenciaProps.length === 0) return;

    const propAtual = dadosGlobais.sequenciaProps[indicePropAtual];
    const indicador = document.getElementById('status-audio-tv');
    const volProp = dadosGlobais.volumeProp !== undefined ? dadosGlobais.volumeProp : 100;

    if (playerProp && typeof playerProp.setVolume === 'function') {
        playerProp.setVolume(volProp);
    }

    if (propAtual && propAtual.comSom && volProp > 0) {
        if (playerProp && typeof playerProp.unMute === 'function') playerProp.unMute();
        if (indicador) {
            indicador.innerText = `🔊 ${propAtual.nome} (${volProp}%)`;
            indicador.classList.remove('hidden');
        }
    } else {
        if (playerProp && typeof playerProp.mute === 'function') playerProp.mute();
        if (indicador) {
            indicador.innerText = `🔇 ${propAtual ? propAtual.nome : 'Mudo'}`;
            indicador.classList.remove('hidden');
        }
    }
}

window.mudarAba = function(aba) {
    const viewPainel = document.getElementById('view-painel');
    const viewTv = document.getElementById('view-tv');
    const modalSom = document.getElementById('modal-ativar-som');

    if (aba === 'tv') {
        viewPainel.classList.add('hidden');
        viewTv.classList.remove('hidden');
        if (modalSom) modalSom.classList.remove('hidden');

        try {
            const elem = document.documentElement;
            if (elem.requestFullscreen) {
                elem.requestFullscreen();
            } else if (elem.webkitRequestFullscreen) {
                elem.webkitRequestFullscreen();
            }
        } catch (e) {
            console.log("Modo tela cheia não suportado ou bloqueado.", e);
        }

        solicitarWakeLock();
    } else {
        viewTv.classList.add('hidden');
        viewPainel.classList.remove('hidden');
        if (playerProp && typeof playerProp.destroy === 'function') playerProp.destroy();

        if (wakeLock !== null) {
            wakeLock.release().then(() => {
                wakeLock = null;
            });
        }

        renderizarPainel();
    }
};

window.iniciarTransmissaoComSom = function() {
    const modalSom = document.getElementById('modal-ativar-som');
    if (modalSom) modalSom.classList.add('hidden');
    iniciarPlayerPropagandas();
    solicitarWakeLock();
};

function extrairIdYoutube(urlOuId) {
    if (!urlOuId) return '';
    let id = urlOuId.trim();

    if (id.includes('/shorts/')) {
        const partes = id.split('/shorts/');
        if (partes[1]) return partes[1].split('?')[0].split('/')[0];
    }

    if (id.includes('/live/')) {
        const partes = id.split('/live/');
        if (partes[1]) return partes[1].split('?')[0].split('/')[0];
    }

    if (id.includes('youtube.com') || id.includes('youtu.be')) {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = id.match(regExp);
        if (match && match[2].length === 11) return match[2];
    }
    return id;
}

window.adicionarPropaganda = function() {
    const nome = document.getElementById('input-nome-prop').value.trim();
    const link = document.getElementById('input-link-prop').value.trim();
    const comSom = document.getElementById('input-com-som-prop').checked;

    if (!nome || !link) {
        alert('Preencha o nome e o link da propaganda.');
        return;
    }

    dadosGlobais.bibliotecaProps.push({ id: extrairIdYoutube(link), nome: nome, comSom: comSom });
    salvarNoFirebase(dadosGlobais);

    document.getElementById('input-nome-prop').value = '';
    document.getElementById('input-link-prop').value = '';
    document.getElementById('input-com-som-prop').checked = false;
};

window.removerPropagandaBiblioteca = function(index) {
    dadosGlobais.bibliotecaProps.splice(index, 1);
    salvarNoFirebase(dadosGlobais);
};

window.adicionarNaSequencia = function(id, nome, comSom) {
    dadosGlobais.sequenciaProps.push({ id: id, nome: nome, comSom: comSom });
    salvarNoFirebase(dadosGlobais);
};

window.removerDaSequencia = function(index) {
    dadosGlobais.sequenciaProps.splice(index, 1);
    salvarNoFirebase(dadosGlobais);
};

window.salvarSequencia = function() {
    if (dadosGlobais.sequenciaProps.length === 0) {
        alert('A sequência está vazia!');
        return;
    }
    salvarNoFirebase(dadosGlobais);
    alert('Sequência salva no Firebase com sucesso!');
};

function renderizarPainel() {
    const rangeProp = document.getElementById('range-vol-prop');
    const labelProp = document.getElementById('label-vol-prop');
    if (rangeProp && dadosGlobais.volumeProp !== undefined) {
        rangeProp.value = dadosGlobais.volumeProp;
        if (labelProp) labelProp.innerText = `${dadosGlobais.volumeProp}%`;
    }

    const containerBib = document.getElementById('lista-biblioteca-props');
    if (containerBib) {
        containerBib.innerHTML = dadosGlobais.bibliotecaProps.length === 0 ? '<p class="text-xs text-gray-500 italic">Nenhuma propaganda.</p>' : '';
        dadosGlobais.bibliotecaProps.forEach((prop, index) => {
            containerBib.innerHTML += `
                <div class="flex items-center justify-between bg-gray-950 border border-gray-800 p-2.5 rounded-xl text-xs">
                    <div class="truncate mr-2">
                        <span class="font-medium">${prop.nome}</span>
                        <span class="ml-1 text-[10px] px-1.5 py-0.5 rounded ${prop.comSom ? 'bg-pink-900/60 text-pink-300' : 'bg-gray-800 text-gray-400'}">${prop.comSom ? '🔊 Com Som' : '🔇 Mudo'}</span>
                    </div>
                    <button onclick="removerPropagandaBiblioteca(${index})" class="text-red-400 hover:text-red-300 p-1 shrink-0">🗑️</button>
                </div>
            `;
        });
    }

    const containerSeletor = document.getElementById('seletor-adicionar-sequencia');
    if (containerSeletor) {
        containerSeletor.innerHTML = dadosGlobais.bibliotecaProps.length === 0 ? '<p class="text-xs text-gray-500 italic">Cadastre propagandas acima.</p>' : '';
        dadosGlobais.bibliotecaProps.forEach((prop) => {
            const comSomStr = prop.comSom ? 'true' : 'false';
            containerSeletor.innerHTML += `
                <div class="flex items-center justify-between bg-gray-900 border border-gray-800 p-2.5 rounded-xl text-xs">
                    <div class="truncate mr-2">
                        <span class="truncate">${prop.nome}</span>
                        <span class="text-[10px] text-gray-400">(${prop.comSom ? 'Com Som' : 'Mudo'})</span>
                    </div>
                    <button onclick="adicionarNaSequencia('${prop.id}', '${prop.nome.replace(/'/g, "\\'")}', ${comSomStr})" class="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded font-bold shrink-0">➕ Adicionar</button>
                </div>
            `;
        });
    }

    const containerSeq = document.getElementById('lista-sequencia-atual');
    if (containerSeq) {
        containerSeq.innerHTML = dadosGlobais.sequenciaProps.length === 0 ? '<p class="text-xs text-gray-500 italic">Sequência vazia.</p>' : '';
        dadosGlobais.sequenciaProps.forEach((prop, index) => {
            containerSeq.innerHTML += `
                <div class="flex items-center justify-between bg-gray-900 border border-gray-800 p-2.5 rounded-xl text-xs">
                    <div class="flex items-center space-x-2 truncate mr-2">
                        <span class="text-gray-500 font-bold">${index + 1}.</span>
                        <span class="truncate">${prop.nome}</span>
                        <span class="text-[10px] text-gray-400">(${prop.comSom ? 'Com Som' : 'Mudo'})</span>
                    </div>
                    <button onclick="removerDaSequencia(${index})" class="text-red-400 hover:text-red-300 p-1 shrink-0">❌</button>
                </div>
            `;
        });
    }
}

function iniciarPlayerPropagandas() {
    if (playerProp && typeof playerProp.destroy === 'function') {
        playerProp.destroy();
    }

    const containerProp = document.getElementById('player-vertical-container');
    if (containerProp) {
        containerProp.innerHTML = '<div id="yt-player-prop" class="w-full h-full"></div>';
    }

    if (!dadosGlobais.sequenciaProps || dadosGlobais.sequenciaProps.length === 0) return;

    const idsPlaylist = dadosGlobais.sequenciaProps.map(p => p.id);
    const indiceSalvo = localStorage.getItem('tv_salao_indice_prop');

    if (indiceSalvo !== null && parseInt(indiceSalvo, 10) < idsPlaylist.length) {
        indicePropAtual = parseInt(indiceSalvo, 10);
    } else {
        indicePropAtual = 0;
    }

    playerProp = new YT.Player('yt-player-prop', {
        height: '100%',
        width: '100%',
        videoId: idsPlaylist[indicePropAtual],
        playerVars: {
            'autoplay': 1,
            'mute': 1,
            'controls': 0,
            'disablekb': 1,
            'modestbranding': 1,
            'playsinline': 1
        },
        events: {
            'onReady': (event) => {
                event.target.playVideo();
                aplicarVolumeEAudioAtual();
            },
            'onStateChange': (event) => {
                if (event.data === YT.PlayerState.ENDED) {
                    indicePropAtual = (indicePropAtual + 1) % idsPlaylist.length;
                    localStorage.setItem('tv_salao_indice_prop', indicePropAtual);
                    playerProp.loadVideoById(idsPlaylist[indicePropAtual]);
                    aplicarVolumeEAudioAtual();
                }
            }
        }
    });
}
