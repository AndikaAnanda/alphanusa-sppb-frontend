<script lang="ts">
	import { goto } from '$app/navigation';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import User from '@lucide/svelte/icons/user';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import AuthShell from '$lib/components/layout/auth-shell.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { fieldErrors, registerSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';
	import type { Role } from '$lib/types';
	import { cn } from '$lib/utils';

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let department = $state('');
	let role = $state<Role>('pemohon');
	let errors = $state<Record<string, string>>({});
	let submitting = $state(false);

	const roles: { key: Role; label: string; desc: string; icon: typeof User }[] = [
		{ key: 'pemohon', label: 'Pemohon', desc: 'Mengajukan pembelian', icon: User },
		{ key: 'admin', label: 'Admin', desc: 'Menyetujui & memproses', icon: ShieldCheck }
	];

	onMount(() => {
		if (auth.isAuthenticated) void goto('/', { replaceState: true });
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting) return;

		const parsed = registerSchema.safeParse({ name, email, password, department, role });
		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		submitting = true;
		try {
			// Registration issues no token, so the new account signs in separately.
			const message = await auth.register(parsed.data);
			toast.success('Pendaftaran berhasil', { description: message ?? 'Silakan masuk.' });
			await goto('/login', { replaceState: true });
		} catch (err) {
			toast.error('Gagal mendaftar', { description: getErrorMessage(err) });
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>Daftar — SIPBB</title>
</svelte:head>

<AuthShell>
	<h2 class="font-display text-[26px] font-semibold tracking-tight">Daftar</h2>
	<p class="text-muted-foreground mt-1 text-[13.5px]">
		Buat akun untuk mulai menggunakan sistem pengajuan.
	</p>

	<form class="mt-7 flex flex-col gap-4" onsubmit={submit} novalidate>
		<div class="space-y-2">
			<Label>Daftar sebagai</Label>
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
			<Label for="name">Nama lengkap</Label>
			<Input
				id="name"
				bind:value={name}
				placeholder="mis. Rani Puspita"
				autocomplete="name"
				disabled={submitting}
				aria-invalid={Boolean(errors.name)}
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
				disabled={submitting}
				aria-invalid={Boolean(errors.email)}
			/>
		</div>

		<div class="space-y-1.5">
			<Label for="department">Departemen</Label>
			<Input
				id="department"
				bind:value={department}
				placeholder="mis. IT"
				autocomplete="organization-title"
				disabled={submitting}
				aria-invalid={Boolean(errors.department)}
			/>
		</div>

		<div class="space-y-1.5">
			<Label for="password">Password</Label>
			<Input
				id="password"
				type="password"
				bind:value={password}
				placeholder="Minimal 6 karakter"
				autocomplete="new-password"
				disabled={submitting}
				aria-invalid={Boolean(errors.password)}
			/>
		</div>

		<Button type="submit" size="lg" class="mt-2 w-full" disabled={submitting}>
			{#if submitting}
				<LoaderCircle class="size-4 animate-spin" />
				Memproses…
			{:else}
				<UserPlus class="size-4" />
				Daftar
			{/if}
		</Button>
	</form>

	<p class="text-muted-foreground mt-5 text-center text-[13px]">
		Sudah punya akun?
		<a href="/login" class="text-primary font-semibold hover:underline">Masuk di sini</a>
	</p>
</AuthShell>
