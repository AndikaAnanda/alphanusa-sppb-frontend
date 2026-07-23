<script lang="ts">
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import Boxes from '@lucide/svelte/icons/boxes';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import FileText from '@lucide/svelte/icons/file-text';

	// The frame shared by /login and /register: brand panel on the left, whatever
	// form the page supplies on the right.
	let { children } = $props();

	const steps = [
		{ icon: FileText, title: 'Ajukan', desc: 'Pemohon mengisi rincian barang dan anggaran.' },
		{ icon: BellRing, title: 'Notifikasi', desc: 'PIC logistik menerima pemberitahuan pengajuan.' },
		{ icon: CheckCheck, title: 'Disetujui', desc: 'PIC memproses hingga barang diterima.' }
	];
</script>

<div class="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
	<!-- Brand panel. Hidden on small screens, where the form is the whole point. -->
	<aside
		class="bg-navy text-navy-foreground relative hidden overflow-hidden p-12 lg:flex lg:flex-col"
	>
		<!-- Soft colour wash built from the app's own budget tokens. -->
		<div
			class="bg-primary/25 pointer-events-none absolute -top-32 -left-24 size-[26rem] rounded-full blur-3xl"
			aria-hidden="true"
		></div>
		<div
			class="bg-capex/20 pointer-events-none absolute -right-20 bottom-8 size-80 rounded-full blur-3xl"
			aria-hidden="true"
		></div>
		<div
			class="bg-opex/20 pointer-events-none absolute right-32 -bottom-24 size-72 rounded-full blur-3xl"
			aria-hidden="true"
		></div>

		<div class="relative flex items-center gap-3">
			<span
				class="grid size-10 place-items-center rounded-xl bg-linear-to-br from-sky-500/80 to-blue-900 ring-1 ring-white/15 ring-inset"
			>
				<Boxes class="size-5.5 text-white" />
			</span>
			<span class="font-display text-xl leading-none font-bold tracking-wide">SIPBB</span>
		</div>

		<div class="relative mt-auto">
			<h1 class="font-display max-w-md text-[40px] leading-[1.1] font-bold tracking-tight">
				Pengajuan pembelian, tanpa bolak-balik.
			</h1>
			<p class="text-navy-muted mt-4 max-w-md text-[14.5px] leading-relaxed">
				Satu tempat untuk mengajukan kebutuhan barang, memantau anggaran CapEx dan OpEx, serta
				melacak status hingga barang diterima.
			</p>

			<ul class="mt-10 flex flex-col gap-4">
				{#each steps as step, i (step.title)}
					{@const Icon = step.icon}
					<li class="flex items-start gap-3.5">
						<span
							class="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/10 ring-inset"
						>
							<Icon class="size-4.5" />
						</span>
						<div class="pt-0.5">
							<div class="flex items-center gap-2 text-[13.5px] font-semibold">
								<span class="text-navy-muted font-mono text-[11px]">
									{String(i + 1).padStart(2, '0')}
								</span>
								{step.title}
							</div>
							<p class="text-navy-muted mt-0.5 text-[12.5px]">{step.desc}</p>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	</aside>

	<main class="flex items-center justify-center px-5 py-12">
		<div class="w-full max-w-[400px]">
			<!-- Brand mark repeats here for the mobile layout, where the panel is hidden. -->
			<div class="mb-8 flex items-center gap-3 lg:hidden">
				<span
					class="bg-navy grid size-10 place-items-center rounded-xl ring-1 ring-black/5 ring-inset"
				>
					<Boxes class="size-5.5 text-white" />
				</span>
				<span class="font-display text-xl leading-none font-bold tracking-wide">SIPBB</span>
			</div>

			{@render children()}

			<p class="text-muted-foreground mt-6 text-center text-[11.5px] leading-relaxed">
				Copyright &copy; 2026 Alphanusa. All rights reserved.
			</p>
		</div>
	</main>
</div>
