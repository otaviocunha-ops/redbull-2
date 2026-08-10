import { useEffect, useRef, type MutableRefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import CanModel from './CanModel';
import blueberryUrl from '../../assets/texturas/blueberry.jpg?url';
import './CanFlight.css';

gsap.registerPlugin(ScrollTrigger);

export type CanFlightProps = {
	labelUrl?: string;
	labelUrls?: string[];
	spinBoostKey?: number;
	carouselSpinRef?: MutableRefObject<number>;
	carouselActiveRef?: MutableRefObject<boolean>;
};

type Rect = { left: number; top: number; width: number; height: number; cx: number; cy: number };

function readRect(el: Element | null): Rect | null {
	if (!el) return null;
	const r = el.getBoundingClientRect();
	if (r.width < 2 || r.height < 2) return null;
	return {
		left: r.left,
		top: r.top,
		width: r.width,
		height: r.height,
		cx: r.left + r.width / 2,
		cy: r.top + r.height / 2,
	};
}

function visibleSlot(selector: string): Element | null {
	const nodes = document.querySelectorAll(selector);
	for (const node of nodes) {
		const style = getComputedStyle(node);
		if (style.display === 'none' || style.visibility === 'hidden') continue;
		const parent = node.closest(
			'.can-container, .can-mobile, .hero__product, .flavor-spotlight',
		);
		if (parent) {
			const ps = getComputedStyle(parent);
			if (ps.display === 'none' || ps.visibility === 'hidden') continue;
		}
		const r = node.getBoundingClientRect();
		if (r.width < 2 || r.height < 2) continue;
		return node;
	}
	return null;
}

function clamp(v: number, min = 0, max = 1) {
	return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number) {
	return a + (b - a) * t;
}

/** Ease profissional no caminho (não atrasa o scroll — só remapeia o progresso) */
function easeInOutCubic(t: number) {
	const x = clamp(t);
	return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

export default function CanFlight({
	labelUrl = blueberryUrl,
	labelUrls = [blueberryUrl],
	spinBoostKey = 0,
	carouselSpinRef,
	carouselActiveRef,
}: CanFlightProps) {
	const layerRef = useRef<HTMLDivElement>(null);
	const dockProgressRef = useRef(0);
	const baseSize = useRef({ w: 0, h: 0 });
	/** Posição do card laranja congelada no início da perna B */
	const spotFromRef = useRef<Rect | null>(null);

	useEffect(() => {
		const layer = layerRef.current;
		if (!layer) return;

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let stDock: ScrollTrigger | null = null;
		let stSpot: ScrollTrigger | null = null;
		let scrollTicking = false;
		let running = true;

		const measureBase = () => {
			const hero = readRect(visibleSlot('[data-can-slot="hero"]'));
			if (!hero) return;
			// Mantém o tamanho do canvas estável (evita resize WebGL = teleporte/jank)
			if (baseSize.current.w < 2 || Math.abs(baseSize.current.w - hero.width) > 120) {
				baseSize.current = { w: hero.width, h: hero.height };
			}
		};

		const apply = (rawDock: number, rawSpot: number) => {
			measureBase();
			const hero = readRect(visibleSlot('[data-can-slot="hero"]'));
			const dock = readRect(visibleSlot('[data-can-slot="dock"]'));
			const spotlight = readRect(visibleSlot('[data-can-slot="spotlight"]'));
			const base = baseSize.current;

			/*
			 * Última dobra (Hyperspeed): some com a lata fixa pra não sobrepor
			 * a estrada neon — o spotlight ainda reporta progress=1 depois do pin.
			 */
			const finale = document.getElementById('wiiings');
			if (finale) {
				const finaleTop = finale.getBoundingClientRect().top;
				if (finaleTop < window.innerHeight * 0.72) {
					layer.style.opacity = '0';
					return;
				}
			}

			if (!hero && !dock && !spotlight) {
				layer.style.opacity = '0';
				return;
			}

			if (base.w < 2 || base.h < 2) {
				if (hero) baseSize.current = { w: hero.width, h: hero.height };
				else return;
			}

			const ease = (p: number) =>
				reducedMotion ? (p >= 0.5 ? 1 : 0) : easeInOutCubic(p);

			/*
			 * Duas pernas encadeadas:
			 *   A) hero  → card laranja (Benefits/Ingredients)
			 *   B) card  → spotlight do sabor (lata cresce e centraliza)
			 * A perna B só assume quando começa de fato, então a lata fica
			 * encaixada no card durante toda a dobra do meio.
			 */
			const onSpotLeg = rawSpot > 0 && !!spotlight;

			/*
			 * O card laranja desgruda e sobe embora enquanto o spotlight entra.
			 * Se a perna B interpolasse a partir do rect vivo dele, a lata
			 * balançaria (sobe, desce, volta). Então congelamos a posição do
			 * card no instante em que a perna B começa: a lata segura o ponto na
			 * tela e desliza limpo até o centro do spotlight.
			 */
			if (onSpotLeg) {
				if (!spotFromRef.current && dock) spotFromRef.current = dock;
			} else {
				spotFromRef.current = null;
			}

			const from = onSpotLeg
				? (spotFromRef.current ?? dock ?? hero!)
				: (hero ?? dock ?? spotlight!);
			/*
			 * Antes do spotlight grudar no topo, o centro dele ainda está abaixo
			 * da tela — mirar nele faria a lata descer para só depois voltar.
			 * Como a dobra existe justamente para centralizar a lata, o alvo
			 * vertical é direto o meio da viewport (onde o sticky vai pará-la).
			 */
			const to = onSpotLeg
				? { ...spotlight!, cy: window.innerHeight / 2 }
				: (dock ?? hero!);
			const t = ease(onSpotLeg ? rawSpot : rawDock);

			// Trava a lata de frente assim que ela encaixa no card e mantém assim
			dockProgressRef.current = onSpotLeg ? 1 : t;

			const scaleTo = Math.min(to.width / base.w, to.height / base.h);
			const scaleFrom = onSpotLeg
				? Math.min(from.width / base.w, from.height / base.h)
				: 1;
			const scale = lerp(scaleFrom, scaleTo, t);
			const cx = lerp(from.cx, to.cx, t);
			const cy = lerp(from.cy, to.cy, t);

			const x = cx - base.w / 2;
			const y = cy - base.h / 2;

			layer.style.opacity = '1';
			layer.style.width = `${base.w}px`;
			layer.style.height = `${base.h}px`;
			// left/top fixos em 0 — movimento 100% via transform (GPU, 1:1 com o scroll)
			layer.style.left = '0';
			layer.style.top = '0';
			layer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;

			/*
			 * No card laranja a lata fica SOB a máscara (z6) que corta a parte de
			 * baixo; já no spotlight ela precisa ficar SOBRE o título do sabor.
			 * No hero: abaixo das setas/UI (z45+) pra não roubar o clique do carrossel.
			 */
			const docked = !onSpotLeg && t > 0.88;
			layer.style.zIndex = onSpotLeg && t > 0.12 ? '6' : docked ? '5' : '28';
			layer.dataset.docked = docked ? 'true' : 'false';
			layer.style.pointerEvents = !onSpotLeg && t < 0.12 ? 'auto' : 'none';
		};

		const syncFrame = () => {
			scrollTicking = false;
			if (!running) return;
			// Progresso 1:1 com o scroll — sem damping/lag
			apply(stDock?.progress ?? 0, stSpot?.progress ?? 0);
		};

		const kick = () => {
			if (scrollTicking) return;
			scrollTicking = true;
			requestAnimationFrame(syncFrame);
		};

		const setupTrigger = () => {
			stDock?.kill();
			stSpot?.kill();
			stDock = null;
			stSpot = null;

			const hero = document.querySelector('.hero');
			const stage = document.querySelector('.product-stage');
			const benefitsInner = document.querySelector('[data-benefits-inner]');
			const spotlight = document.querySelector('.flavor-spotlight');
			const spotlightInner = document.querySelector('[data-flavor-spotlight-inner]');

			if (!hero && !stage && !spotlight) {
				apply(0, 0);
				return;
			}

			// Perna A: hero → card laranja da dobra de Benefits/Ingredients
			if (hero || stage) {
				stDock = ScrollTrigger.create({
					trigger: hero ?? stage!,
					start: hero ? 'bottom 55%' : 'top 95%',
					endTrigger: benefitsInner ?? stage ?? hero!,
					end: benefitsInner ? 'center center' : '+=70%',
					scrub: true,
					invalidateOnRefresh: true,
					onUpdate: kick,
					onRefresh: kick,
				});
			}

			/*
			 * Perna B: card → spotlight. Termina quando a seção gruda no topo
			 * (início do pin / carrossel de sabores).
			 */
			if (spotlight) {
				stSpot = ScrollTrigger.create({
					trigger: spotlight,
					start: 'top bottom',
					endTrigger: spotlightInner ?? spotlight,
					end: 'top top',
					scrub: true,
					invalidateOnRefresh: true,
					onUpdate: kick,
					onRefresh: kick,
				});
			}

			kick();
		};

		const onResize = () => {
			baseSize.current = { w: 0, h: 0 };
			measureBase();
			ScrollTrigger.refresh();
			kick();
		};

		setupTrigger();
		measureBase();
		kick();

		// Re-setup depois do layout Astro/React assentar
		const readyId = window.setTimeout(() => {
			setupTrigger();
			ScrollTrigger.refresh();
			kick();
		}, 120);

		window.addEventListener('scroll', kick, { passive: true });
		window.addEventListener('resize', onResize);

		return () => {
			running = false;
			window.clearTimeout(readyId);
			window.removeEventListener('scroll', kick);
			window.removeEventListener('resize', onResize);
			stDock?.kill();
			stSpot?.kill();
		};
	}, []);

	return (
		<div ref={layerRef} className="can-flight" aria-hidden="true">
			<CanModel
				labelUrl={labelUrl}
				labelUrls={labelUrls}
				spinBoostKey={spinBoostKey}
				dockProgressRef={dockProgressRef}
				carouselSpinRef={carouselSpinRef}
				carouselActiveRef={carouselActiveRef}
			/>
		</div>
	);
}
