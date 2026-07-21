<script lang="ts">
	import { goto } from '$app/navigation';
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import Boxes from '@lucide/svelte/icons/boxes';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import FileText from '@lucide/svelte/icons/file-text';
	import LogIn from '@lucide/svelte/icons/log-in';
	import Truck from '@lucide/svelte/icons/truck';
	import User from '@lucide/svelte/icons/user';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { fieldErrors, loginSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';
	import type { Role } from '$lib/types';
	import { cn } from '$lib/utils';

	let nama = $state('');
	let email = $state('');
	let password = $state('');
	let role = $state<Role>('pemohon');
	let errors = $state<Record<string, string>>({});

	const roles: { key: Role; label: string; desc: string; icon: typeof User }[] = [
		{ key: 'pemohon', label: 'Pemohon', desc: 'Mengajukan pembelian', icon: User },
		{ key: 'pic', label: 'PIC', desc: 'Menyetujui & memproses', icon: Truck }
	];

	const steps = [
		{ icon: FileText, title: 'Ajukan', desc: 'Pemohon mengisi rincian barang dan anggaran.' },
		{ icon: BellRing, title: 'Notifikasi', desc: 'PIC logistik menerima pemberitahuan pengajuan.' },
		{ icon: CheckCheck, title: 'Disetujui', desc: 'PIC memproses hingga barang diterima.' }
	];

	// Someone who is already signed in has no business on this page.
	onMount(() => {
		if (auth.isAuthenticated) void goto('/', { replaceState: true });
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();

		const parsed = loginSchema.safeParse({ nama, email, password, role });
		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		const { nama: n, email: e, role: r } = parsed.data;
		auth.login({ nama: n, email: e, role: r });
		toast.success(`Selamat datang, ${n}`, {
			description: r === 'pic' ? 'Masuk sebagai PIC.' : 'Masuk sebagai Pemohon.'
		});
		void goto('/', { replaceState: true });
	}
</script>

<svelte:head>
	<title>Masuk — SIPBB</title>
</svelte:head>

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

	<!-- Sign-in form -->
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

			<h2 class="font-display text-[26px] font-semibold tracking-tight">Masuk</h2>
			<p class="text-muted-foreground mt-1 text-[13.5px]">
				Pilih peran Anda untuk melanjutkan ke sistem pengajuan.
			</p>

			<form class="mt-7 flex flex-col gap-4" onsubmit={submit} novalidate>
				<div class="space-y-2">
					<Label>Masuk sebagai</Label>
					<div class="grid grid-cols-2 gap-2.5">
						{#each roles as r (r.key)}
							{@const Icon = r.icon}
							<button
								type="button"
								onclick={() => (role = r.key)}
								aria-pressed={role === r.key}
								class={cn(
									'cursor-pointer rounded-xl border-[1.5px] px-3 py-3 text-left transition-colors',
									role === r.key ? 'border-primary bg-primary/5' : 'hover:border-primary/40 bg-card'
								)}
							>
								<Icon
									class={cn('size-4.5', role === r.key ? 'text-primary' : 'text-muted-foreground')}
								/>
								<div class="mt-2 text-[13.5px] font-semibold">{r.label}</div>
								<div class="text-muted-foreground text-[11.5px]">{r.desc}</div>
							</button>
						{/each}
					</div>
				</div>

				<div class="space-y-1.5">
					<Label for="nama">Nama lengkap</Label>
					<Input
						id="nama"
						bind:value={nama}
						placeholder="mis. Rani Puspita"
						autocomplete="name"
						aria-invalid={Boolean(errors.nama)}
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="email">Email</Label>
					<Input
						id="email"
						type="email"
						bind:value={email}
						placeholder="nama@perusahaan.co.id"
						autocomplete="email"
						aria-invalid={Boolean(errors.email)}
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="password">Password</Label>
					<Input
						id="password"
						type="password"
						bind:value={password}
						placeholder="Minimal 6 karakter"
						autocomplete="current-password"
						aria-invalid={Boolean(errors.password)}
					/>
				</div>

				<Button type="submit" size="lg" class="mt-2 w-full">
					<LogIn class="size-4" />
					Masuk
				</Button>
			</form>

			<p class="text-muted-foreground mt-6 text-center text-[11.5px] leading-relaxed">
				Copyright &copy; 2026 Alphanusa. All rights reserved.
			</p>
		</div>
	</main>
</div>
