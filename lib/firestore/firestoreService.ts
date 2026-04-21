import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { slugify } from '@/lib/utils/slugify';
import { getPlano } from '@/lib/plans';
import { estaNoHorarioProfissional } from '@/lib/utils/availability';

// ─── Tipos ────────────────────────────────────────────────────────────────────

export interface Convite {
  id?: string;
  tenantId: string;
  email: string;
  papel: 'admin' | 'profissional' | 'recepcionista';
  status: 'pendente' | 'aceito' | 'revogado';
  aceitoPor?: string;
  criadoEm?: Timestamp;
}

export type StatusAgendamento = 'pendente' | 'confirmado' | 'concluido' | 'cancelado' | 'no_show';

export interface Agendamento {
  id?: string;
  tenantId: string;
  clienteId: string;
  profissionalId: string;
  servicoId: string;
  inicio: Timestamp;
  fim: Timestamp;
  status: StatusAgendamento;
  valor: number;
  pago: boolean;
  gateway?: 'mercadopago' | 'pagseguro' | null;
  gatewayRef?: string;
  notas?: string;
  criadoEm?: Timestamp;
  nomeCliente?: string;
  telefoneCliente?: string;
  pacoteVendaId?: string; // ID do PacoteComprado usado
  sessaoNumero?: number;   // Qual sessão do pacote foi essa
}

export interface Cliente {
  id?: string;
  tenantId: string;
  nome: string;
  telefone: string;
  email?: string;
  nivelFidelidade: 'bronze' | 'prata' | 'ouro';
  tipo: 'pacote' | 'normal';
  totalVisitas: number;
  tempoVinculo: Timestamp;
  criadoEm?: Timestamp;
}

export interface ExcecaoDisponibilidade {
  inicio: Timestamp;
  fim: Timestamp;
  tipo: 'folga' | 'horario_alternativo';
  abertura?: string;
  fechamento?: string;
}

export interface Profissional {
  id?: string;
  tenantId: string;
  userId?: string;
  nome: string;
  especialidades: string[];
  fotoUrl?: string;
  ativo: boolean;
  comissaoPct: number;
  disponibilidade?: {
    horaInicio: string;
    horaFim: string;
    dias: string[]; // seg, ter, qua, qui, sex, sab, dom
  };
  folgas?: string[]; // yyyy-mm-dd
  excecoes?: ExcecaoDisponibilidade[];
}

export interface Servico {
  id?: string;
  tenantId: string;
  nome: string;
  descricao?: string;
  duracaoMin: number;
  preco: number;
  categoria: string;
  profissionaisIds: string[];
  ativo: boolean;
}

export interface NivelFidelidadeConfig {
  id?: string;
  tenantId: string;
  nome: string;
  minimoVisitas: number;
  beneficio: string;
  ativo: boolean;
  criadoEm?: Timestamp;
}

export type ContaFinanceiraTipo = 'pagar' | 'receber';
export type ContaFinanceiraStatus = 'aberto' | 'pago' | 'cancelado';

export interface ContaFinanceira {
  id?: string;
  tenantId: string;
  tipo: ContaFinanceiraTipo;
  descricao: string;
  categoria: string;
  valor: number;
  vencimento: Timestamp;
  status: ContaFinanceiraStatus;
  criadoEm?: Timestamp;
  /** Origem quando gerado automaticamente (ex.: comissão ao concluir agendamento). */
  agendamentoId?: string;
  profissionalId?: string;
}

export interface PacoteFidelizacao {
  id?: string;
  tenantId: string;
  nome: string;
  totalSessoes: number;
  validadeDias: number;
  preco: number;
  ativo: boolean;
  criadoEm?: Timestamp;
}

export interface PacoteComprado {
  id?: string;
  tenantId: string;
  clienteId: string;
  pacoteId: string;
  nomePacote: string;
  sessoesTotais: number;
  sessoesRestantes: number;
  validade: Timestamp;
  status: 'ativo' | 'esgotado' | 'expirado';
  criadoEm: Timestamp;
}

// ─── Helpers de path ─────────────────────────────────────────────────────────

const tenantPath = (tenantId: string) => `tenantData/${tenantId}`;
const agendamentosCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'agendamentos');
const clientesCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'clientes');
const profissionaisCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'profissionais');
const servicosCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'servicos');
const financeiroCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'financeiro');
const fidelizacaoCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'fidelizacao');
const pacotesCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'pacotes');
const pacotesCompradosCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'pacotesVendas');
const convitesCol = (tenantId: string) => collection(db, tenantPath(tenantId), 'convites');

// ─── Convites e Equipe ────────────────────────────────────────────────────────

export async function criarConvite(
  tenantId: string,
  data: Omit<Convite, 'id' | 'tenantId' | 'status' | 'criadoEm'>
) {
  const ref = await addDoc(convitesCol(tenantId), {
    ...data,
    tenantId,
    status: 'pendente',
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function listarConvites(tenantId: string): Promise<Convite[]> {
  const q = query(convitesCol(tenantId), orderBy('criadoEm', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Convite));
}

export async function buscarConvite(tenantId: string, conviteId: string): Promise<Convite | null> {
  const ref = doc(convitesCol(tenantId), conviteId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Convite) : null;
}

export async function revogarConvite(tenantId: string, conviteId: string) {
  const ref = doc(convitesCol(tenantId), conviteId);
  await updateDoc(ref, { status: 'revogado', atualizadoEm: serverTimestamp() });
}

export async function aceitarConvite(tenantId: string, conviteId: string, uid: string) {
  const ref = doc(convitesCol(tenantId), conviteId);
  await updateDoc(ref, { status: 'aceito', aceitoPor: uid, atualizadoEm: serverTimestamp() });
}

export async function juntarEquipeComConvite(tenantId: string, conviteId: string, uid: string, papel: string) {
  // 1. Marca o convite como aceito
  await aceitarConvite(tenantId, conviteId, uid);
  // 2. Atualiza o papel do user (as regras exigem inviteId)
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, { 
    tenantId, 
    papel, 
    inviteId: conviteId,
    atualizadoEm: serverTimestamp() 
  });
}

export async function listarEquipeDoTenant(tenantId: string) {
  const q = query(collection(db, 'users'), where('tenantId', '==', tenantId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─── Agendamentos ─────────────────────────────────────────────────────────────

export async function criarAgendamento(tenantId: string, data: Omit<Agendamento, 'id' | 'tenantId' | 'criadoEm'>) {
  const ref = await addDoc(agendamentosCol(tenantId), {
    ...data,
    tenantId,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function buscarAgendamento(tenantId: string, agendamentoId: string): Promise<Agendamento | null> {
  const ref = doc(agendamentosCol(tenantId), agendamentoId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Agendamento) : null;
}

export async function atualizarStatusAgendamento(tenantId: string, agendamentoId: string, status: StatusAgendamento) {
  const ref = doc(agendamentosCol(tenantId), agendamentoId);
  await updateDoc(ref, { status, atualizadoEm: serverTimestamp() });

  // Lógica de Financeiro ao CONCLUIR
  if (status === 'concluido') {
    const ag = await buscarAgendamento(tenantId, agendamentoId);
    if (!ag) return;

    // 1. Registrar Receita se não veio de pacote (pacote já gera receita na venda)
    if (!ag.pago && !ag.pacoteVendaId) {
      await updateDoc(ref, { pago: true });
      await registrarMovimentacao(tenantId, {
        descricao: `Receita: Agendamento concluído`,
        valor: ag.valor,
        tipo: 'receita',
        categoria: 'Serviço',
        status: 'confirmado',
        agendamentoId: ag.id
      });
    }

    // 2. Gerar Comissão para o profissional
    const prof = await buscarProfissional(tenantId, ag.profissionalId);
    if (prof && prof.comissaoPct > 0) {
      // Verifica se já existe comissão para este agendamento (evita duplicidade)
      const q = query(financeiroCol(tenantId), 
        where('agendamentoId', '==', ag.id), 
        where('categoria', '==', 'Comissão')
      );
      const exists = await getDocs(q);
      
      if (exists.empty) {
        const valorComissao = (ag.valor * prof.comissaoPct) / 100;
        await registrarMovimentacao(tenantId, {
          descricao: `Comissão: ${prof.nome} (Ref: Ag. ${ag.id?.slice(0, 5)})`,
          valor: valorComissao,
          tipo: 'despesa',
          categoria: 'Comissão',
          status: 'pendente',
          agendamentoId: ag.id,
          profissionalId: prof.id
        });
      }
    }
  }
}

/**
 * Altera início/fim (e opcionalmente profissional) com checagem de disponibilidade e conflito.
 * Não permitido para status cancelado ou concluído.
 */
export async function reagendarAgendamento(
  tenantId: string,
  agendamentoId: string,
  opts: { inicio: Date; fim: Date; profissionalId?: string }
): Promise<void> {
  const ag = await buscarAgendamento(tenantId, agendamentoId);
  if (!ag) throw new Error('Agendamento não encontrado.');
  if (ag.status === 'cancelado' || ag.status === 'concluido') {
    throw new Error('Não é possível reagendar agendamento cancelado ou já concluído.');
  }
  if (Number.isNaN(opts.inicio.getTime()) || Number.isNaN(opts.fim.getTime()) || opts.fim <= opts.inicio) {
    throw new Error('Data/hora inválida.');
  }

  const profissionalId = opts.profissionalId ?? ag.profissionalId;
  const profissional = await buscarProfissional(tenantId, profissionalId);
  if (!profissional) throw new Error('Profissional não encontrado.');

  if (!estaNoHorarioProfissional(opts.inicio, opts.fim, profissional)) {
    throw new Error('Fora da disponibilidade do profissional (horário ou folga).');
  }

  const dayStart = new Date(opts.inicio);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(opts.inicio);
  dayEnd.setHours(23, 59, 59, 999);

  const noDia = await buscarAgendamentosProfissionalNoDia(
    tenantId,
    profissionalId,
    Timestamp.fromDate(dayStart),
    Timestamp.fromDate(dayEnd)
  );

  const ni = opts.inicio.getTime();
  const nf = opts.fim.getTime();
  const conflita = noDia.some((a) => {
    if (a.id === agendamentoId) return false;
    if (a.status === 'cancelado' || a.status === 'no_show') return false;
    const ai = a.inicio.toDate().getTime();
    const af = a.fim.toDate().getTime();
    return ni < af && nf > ai;
  });

  if (conflita) throw new Error('Conflito de horário para este profissional.');

  const ref = doc(agendamentosCol(tenantId), agendamentoId);
  await updateDoc(ref, {
    inicio: Timestamp.fromDate(opts.inicio),
    fim: Timestamp.fromDate(opts.fim),
    profissionalId,
    atualizadoEm: serverTimestamp(),
  });
}

export async function buscarServicoPorId(tenantId: string, servicoId: string): Promise<Servico | null> {
  const ref = doc(servicosCol(tenantId), servicoId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Servico) : null;
}

export function subscribeAgendamentos(
  tenantId: string,
  callback: (agendamentos: Agendamento[]) => void
) {
  const q = query(agendamentosCol(tenantId), orderBy('inicio', 'asc'));
  return onSnapshot(q, (snapshot) => {
    const agendamentos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Agendamento));
    callback(agendamentos);
  });
}

export function subscribeAgendamentosCliente(
  tenantId: string,
  clienteId: string,
  callback: (agendamentos: Agendamento[]) => void
) {
  const q = query(agendamentosCol(tenantId), where('clienteId', '==', clienteId), orderBy('inicio', 'asc'));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Agendamento)));
  });
}

/** 
 * Busca movimentações financeiras para métricas (últimos 30 dias)
 */
export async function buscarMetricasFinanceiras(tenantId: string) {
  const trintaDiasAtras = Timestamp.fromDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const q = query(
    financeiroCol(tenantId),
    where('vencimento', '>=', trintaDiasAtras),
    orderBy('vencimento', 'asc')
  );
  
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ContaFinanceira));
}

export async function buscarAgendamentosPorCliente(tenantId: string, clienteId: string): Promise<Agendamento[]> {
  const q = query(
    agendamentosCol(tenantId),
    where('clienteId', '==', clienteId),
    orderBy('inicio', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Agendamento));
}

// ─── Clientes ─────────────────────────────────────────────────────────────────

export async function criarCliente(tenantId: string, data: Omit<Cliente, 'id' | 'tenantId' | 'criadoEm'>) {
  const ref = await addDoc(clientesCol(tenantId), {
    ...data,
    tenantId,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function buscarClientes(tenantId: string): Promise<Cliente[]> {
  const snapshot = await getDocs(clientesCol(tenantId));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Cliente));
}

export async function buscarCliente(tenantId: string, clienteId: string): Promise<Cliente | null> {
  const ref = doc(clientesCol(tenantId), clienteId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Cliente) : null;
}

export async function atualizarCliente(tenantId: string, clienteId: string, data: Partial<Cliente>) {
  const ref = doc(clientesCol(tenantId), clienteId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

export async function removerCliente(tenantId: string, clienteId: string) {
  const ref = doc(clientesCol(tenantId), clienteId);
  await deleteDoc(ref);
}

// ─── Profissionais ────────────────────────────────────────────────────────────

export async function buscarProfissionais(tenantId: string): Promise<Profissional[]> {
  const q = query(profissionaisCol(tenantId), where('ativo', '==', true));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Profissional));
}

export async function criarProfissional(tenantId: string, data: Omit<Profissional, 'id' | 'tenantId'>) {
  // 1. Buscar o plano do tenant para validar limites
  const tenant = await buscarTenant(tenantId);
  const plano = getPlano(tenant?.planoId || 'trial');
  
  // 2. Contar profissionais ativos
  const profissionais = await buscarProfissionais(tenantId);
  if (profissionais.length >= plano.maxProfissionais) {
    throw new Error(`Limite do plano atingido: seu plano permite até ${plano.maxProfissionais} profissionais ativos.`);
  }

  const ref = await addDoc(profissionaisCol(tenantId), { ...data, tenantId });
  return ref.id;
}

export async function buscarTodosProfissionais(tenantId: string): Promise<Profissional[]> {
  const snapshot = await getDocs(profissionaisCol(tenantId));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Profissional));
}

export async function buscarProfissional(tenantId: string, profissionalId: string): Promise<Profissional | null> {
  const ref = doc(profissionaisCol(tenantId), profissionalId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Profissional) : null;
}

export async function atualizarProfissional(
  tenantId: string,
  profissionalId: string,
  data: Partial<Pick<Profissional, 'nome' | 'especialidades' | 'ativo' | 'comissaoPct' | 'fotoUrl' | 'userId' | 'disponibilidade' | 'folgas' | 'excecoes'>>
) {
  const ref = doc(profissionaisCol(tenantId), profissionalId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

// ─── Serviços ─────────────────────────────────────────────────────────────────

export async function buscarServicos(tenantId: string): Promise<Servico[]> {
  const q = query(servicosCol(tenantId), where('ativo', '==', true));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Servico));
}

export async function criarServico(tenantId: string, data: Omit<Servico, 'id' | 'tenantId'>) {
  const ref = await addDoc(servicosCol(tenantId), { ...data, tenantId });
  return ref.id;
}

export async function atualizarServico(
  tenantId: string,
  servicoId: string,
  data: Partial<Pick<Servico, 'nome' | 'duracaoMin' | 'preco' | 'categoria' | 'profissionaisIds' | 'ativo'>>
) {
  const ref = doc(servicosCol(tenantId), servicoId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

export async function desativarServico(tenantId: string, servicoId: string) {
  await atualizarServico(tenantId, servicoId, { ativo: false });
}

// ─── Fidelização ──────────────────────────────────────────────────────────────

export async function criarNivelFidelidade(
  tenantId: string,
  data: Omit<NivelFidelidadeConfig, 'id' | 'tenantId' | 'criadoEm'>
) {
  const ref = await addDoc(fidelizacaoCol(tenantId), {
    ...data,
    tenantId,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function listarNiveisFidelidade(tenantId: string): Promise<NivelFidelidadeConfig[]> {
  const snapshot = await getDocs(fidelizacaoCol(tenantId));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as NivelFidelidadeConfig));
}

export async function atualizarNivelFidelidade(
  tenantId: string,
  nivelId: string,
  data: Partial<Pick<NivelFidelidadeConfig, 'nome' | 'minimoVisitas' | 'beneficio' | 'ativo'>>
) {
  const ref = doc(fidelizacaoCol(tenantId), nivelId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

export async function removerNivelFidelidade(tenantId: string, nivelId: string) {
  const ref = doc(fidelizacaoCol(tenantId), nivelId);
  await deleteDoc(ref);
}

// ─── Pacotes ──────────────────────────────────────────────────────────────────

export async function criarPacoteFidelizacao(
  tenantId: string,
  data: Omit<PacoteFidelizacao, 'id' | 'tenantId' | 'criadoEm'>
) {
  const ref = await addDoc(pacotesCol(tenantId), {
    ...data,
    tenantId,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function listarPacotesFidelizacao(tenantId: string): Promise<PacoteFidelizacao[]> {
  const snapshot = await getDocs(pacotesCol(tenantId));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as PacoteFidelizacao));
}

export async function atualizarPacoteFidelizacao(
  tenantId: string,
  pacoteId: string,
  data: Partial<Pick<PacoteFidelizacao, 'nome' | 'totalSessoes' | 'validadeDias' | 'preco' | 'ativo'>>
) {
  const ref = doc(pacotesCol(tenantId), pacoteId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

// ─── Lógica de Consumo de Pacotes ─────────────────────────────────────────────

export async function venderPacoteParaCliente(
  tenantId: string, 
  clienteId: string, 
  pacote: PacoteFidelizacao
) {
  const validade = new Date();
  validade.setDate(validade.getDate() + pacote.validadeDias);

  const docRef = await addDoc(pacotesCompradosCol(tenantId), {
    tenantId,
    clienteId,
    pacoteId: pacote.id,
    nomePacote: pacote.nome,
    sessoesTotais: pacote.totalSessoes,
    sessoesRestantes: pacote.totalSessoes,
    validade: Timestamp.fromDate(validade),
    status: 'ativo',
    criadoEm: serverTimestamp()
  });

  // Também registra no financeiro
  await registrarMovimentacao(tenantId, {
    descricao: `Venda de Pacote: ${pacote.nome}`,
    valor: pacote.preco,
    tipo: 'receita',
    categoria: 'Pacote',
    metodo: 'dinheiro', // Default, pode ser alterado na UI
    data: Timestamp.now(),
    status: 'confirmado'
  });

  return docRef.id;
}

export async function listarPacotesAtivosCliente(tenantId: string, clienteId: string): Promise<PacoteComprado[]> {
  const q = query(
    pacotesCompradosCol(tenantId), 
    where('clienteId', '==', clienteId),
    where('status', '==', 'ativo'),
    where('validade', '>', Timestamp.now())
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as PacoteComprado));
}

export async function vincularAgendamentoAoPacote(
  tenantId: string, 
  agendamentoId: string, 
  pacoteVendaId: string
) {
  const agRef = doc(agendamentosCol(tenantId), agendamentoId);
  const pacRef = doc(pacotesCompradosCol(tenantId), pacoteVendaId);

  const pacSnap = await getDoc(pacRef);
  if (!pacSnap.exists()) throw new Error('Pacote não encontrado');
  
  const pacData = pacSnap.data() as PacoteComprado;
  if (pacData.sessoesRestantes <= 0) throw new Error('Pacote sem sessões disponíveis');

  const novaSessaoNum = pacData.sessoesTotais - pacData.sessoesRestantes + 1;

  await writeBatch(db)
    .update(agRef, { 
      pacoteVendaId, 
      sessaoNumero: novaSessaoNum,
      pago: true,
      atualizadoEm: serverTimestamp() 
    })
    .update(pacRef, { 
      sessoesRestantes: pacData.sessoesRestantes - 1,
      status: pacData.sessoesRestantes - 1 === 0 ? 'esgotado' : 'ativo',
      atualizadoEm: serverTimestamp() 
    })
    .commit();
}

export async function removerPacoteFidelizacao(tenantId: string, pacoteId: string) {
  const ref = doc(pacotesCol(tenantId), pacoteId);
  await deleteDoc(ref);
}

// ─── Financeiro ───────────────────────────────────────────────────────────────

export async function criarContaFinanceira(
  tenantId: string,
  data: Omit<ContaFinanceira, 'id' | 'tenantId' | 'criadoEm'>
) {
  const ref = await addDoc(financeiroCol(tenantId), {
    ...data,
    tenantId,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

export async function listarContasFinanceiras(tenantId: string): Promise<ContaFinanceira[]> {
  const snapshot = await getDocs(financeiroCol(tenantId));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ContaFinanceira));
}

export async function atualizarContaFinanceira(
  tenantId: string,
  contaId: string,
  data: Partial<Pick<ContaFinanceira, 'tipo' | 'descricao' | 'categoria' | 'valor' | 'vencimento' | 'status'>>
) {
  const ref = doc(financeiroCol(tenantId), contaId);
  await updateDoc(ref, { ...data, atualizadoEm: serverTimestamp() });
}

export async function removerContaFinanceira(tenantId: string, contaId: string) {
  const ref = doc(financeiroCol(tenantId), contaId);
  await deleteDoc(ref);
}

export async function registrarMovimentacao(
  tenantId: string,
  data: {
    descricao: string;
    valor: number;
    tipo: 'receita' | 'despesa';
    categoria: string;
    metodo?: string;
    data?: Timestamp;
    status: 'confirmado' | 'pendente';
    agendamentoId?: string;
    profissionalId?: string;
  }
) {
  return await addDoc(financeiroCol(tenantId), {
    ...data,
    tenantId,
    tipo: data.tipo === 'receita' ? 'receber' : 'pagar',
    status: data.status === 'confirmado' ? 'pago' : 'aberto',
    vencimento: data.data || serverTimestamp(),
    criadoEm: serverTimestamp(),
  });
}

export async function buscarHistoricoFaturamento(tenantId: string): Promise<ContaFinanceira[]> {
  const q = query(
    financeiroCol(tenantId),
    where('categoria', '==', 'assinatura'),
    orderBy('vencimento', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as ContaFinanceira));
}

// ─── Tenants ──────────────────────────────────────────────────────────────────

export interface TenantConfig {
  id?: string;
  nome: string;
  slug: string;
  tipo: 'salao' | 'barbearia' | 'nail' | 'outro';
  /** Dono do estabelecimento (no MVP: igual ao id do tenant). */
  ownerId: string;
  planoId: string;
  status: 'ativo' | 'suspenso' | 'trial';
  logoUrl?: string;
  tema: { base: string; corPrimaria: string };
  dominioCostum?: string;
  ia?: {
    habilitada: boolean;
    provider: 'openai' | 'gemini' | 'custom';
    apiKey: string;
    baseUrl?: string;
    model?: string;
  };
  criadoEm?: Timestamp;
}

export type TipoNegocio = 'salao' | 'barbearia' | 'nail' | 'outro';

export interface OnboardingEstabelecimentoInput {
  nome: string;
  tipo: TipoNegocio;
  horarioAbertura: string;
  horarioFechamento: string;
  /** Códigos: seg, ter, qua, qui, sex, sab, dom */
  diasFuncionamento: string[];
  integracaoMercadoPago: boolean;
  integracaoPagSeguro: boolean;
  iaHabilitada?: boolean;
  iaProvider?: 'openai' | 'gemini' | 'custom';
  iaApiKey?: string;
  iaBaseUrl?: string;
  iaModel?: string;
  integracaoWhatsapp: boolean;
  mpPublicKey?: string;
  mpAccessToken?: string;
  psEmail?: string;
  psToken?: string;
}

function temaPorTipo(tipo: TipoNegocio): { base: string; corPrimaria: string } {
  switch (tipo) {
    case 'salao':
      return { base: 'rose', corPrimaria: '#F59E8A' };
    case 'barbearia':
      return { base: 'dark', corPrimaria: '#F59E0B' };
    case 'nail':
      return { base: 'fucsia', corPrimaria: '#EC4899' };
    default:
      return { base: 'violet', corPrimaria: '#8B5CF6' };
  }
}

/**
 * Cria o tenant (id = userId), configurações e promove o usuário a owner.
 * Ordem das escritas compatível com as security rules.
 */
export async function salvarOnboardingEstabelecimento(
  userId: string,
  input: OnboardingEstabelecimentoInput
) {
  const tenantId = userId;
  const nome = input.nome.trim();
  if (!nome) throw new Error('Nome do estabelecimento é obrigatório.');

  const slug = `${slugify(nome)}-${userId.slice(0, 8)}`;
  const batch = writeBatch(db);

  const tenantRef = doc(db, 'tenants', tenantId);
  const tenantPayload: Omit<TenantConfig, 'id' | 'criadoEm'> = {
    nome,
    slug,
    tipo: input.tipo,
    ownerId: userId,
    planoId: 'trial',
    status: 'trial',
    tema: temaPorTipo(input.tipo),
    ia: {
      habilitada: input.iaHabilitada || false,
      provider: input.iaProvider || 'openai',
      apiKey: input.iaApiKey || '',
      baseUrl: input.iaBaseUrl || '',
      model: input.iaModel || '',
    }
  };
  batch.set(tenantRef, { ...tenantPayload, criadoEm: serverTimestamp() });

  const userRef = doc(db, 'users', userId);
  batch.update(userRef, {
    tenantId,
    papel: 'owner',
    atualizadoEm: serverTimestamp(),
  });

  const configRef = doc(db, 'tenantData', tenantId, 'configuracoes', 'geral');
  batch.set(
    configRef,
    {
      horarioFuncionamento: {
        abertura: input.horarioAbertura,
        fechamento: input.horarioFechamento,
        dias: input.diasFuncionamento,
      },
      integracoes: {
        mercadoPago: input.integracaoMercadoPago,
        pagSeguro: input.integracaoPagSeguro,
        whatsapp: input.integracaoWhatsapp,
        mpPublicKey: input.mpPublicKey || '',
        mpAccessToken: input.mpAccessToken || '',
        psEmail: input.psEmail || '',
        psToken: input.psToken || '',
      },
      ia: {
        habilitada: input.iaHabilitada || false,
        provider: input.iaProvider || 'openai',
        apiKey: input.iaApiKey || '',
        baseUrl: input.iaBaseUrl || '',
        model: input.iaModel || '',
      },
      atualizadoEm: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
}

/** Atualiza dados do estabelecimento após o onboarding (dono do tenant). */
export async function atualizarEstabelecimento(
  tenantId: string,
  ownerUserId: string,
  input: OnboardingEstabelecimentoInput
) {
  const nome = input.nome.trim();
  if (!nome) throw new Error('Nome do estabelecimento é obrigatório.');

  const slug = `${slugify(nome)}-${ownerUserId.slice(0, 8)}`;
  const tenantRef = doc(db, 'tenants', tenantId);
  await updateDoc(tenantRef, {
    nome,
    slug,
    tipo: input.tipo,
    tema: temaPorTipo(input.tipo),
    ia: {
      habilitada: input.iaHabilitada || false,
      provider: input.iaProvider || 'openai',
      apiKey: input.iaApiKey || '',
      baseUrl: input.iaBaseUrl || '',
      model: input.iaModel || '',
    },
    atualizadoEm: serverTimestamp(),
  });

  await atualizarConfiguracoes(tenantId, {
    horarioFuncionamento: {
      abertura: input.horarioAbertura,
      fechamento: input.horarioFechamento,
      dias: input.diasFuncionamento,
    },
    integracoes: {
      mercadoPago: input.integracaoMercadoPago,
      pagSeguro: input.integracaoPagSeguro,
      whatsapp: input.integracaoWhatsapp,
      mpPublicKey: input.mpPublicKey || '',
      mpAccessToken: input.mpAccessToken || '',
      psEmail: input.psEmail || '',
      psToken: input.psToken || '',
    },
    ia: {
      habilitada: input.iaHabilitada || false,
      provider: input.iaProvider || 'openai',
      apiKey: input.iaApiKey || '',
      baseUrl: input.iaBaseUrl || '',
      model: input.iaModel || '',
    },
  });
}

export async function buscarTenant(tenantId: string): Promise<TenantConfig | null> {
  const ref = doc(db, 'tenants', tenantId);
  const snap = await getDoc(ref);
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as TenantConfig) : null;
}

export async function buscarTenantBySlug(slug: string): Promise<TenantConfig | null> {
  const q = query(collection(db, 'tenants'), where('slug', '==', slug));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...docSnap.data() } as TenantConfig;
}

export async function criarTenant(tenantId: string, data: Omit<TenantConfig, 'id' | 'criadoEm'>) {
  await setDoc(doc(db, 'tenants', tenantId), {
    ...data,
    criadoEm: serverTimestamp(),
  });
}

// ─── Configurações do Tenant ──────────────────────────────────────────────────

export async function buscarConfiguracoes(tenantId: string) {
  const ref = doc(db, tenantPath(tenantId), 'configuracoes', 'geral');
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

export async function atualizarConfiguracoes(tenantId: string, data: Record<string, unknown>) {
  const ref = doc(db, tenantPath(tenantId), 'configuracoes', 'geral');
  await setDoc(ref, { ...data, atualizadoEm: serverTimestamp() }, { merge: true });
}

export async function buscarAgendamentosProfissionalNoDia(
  tenantId: string,
  profissionalId: string,
  dayStart: Timestamp,
  dayEnd: Timestamp
): Promise<Agendamento[]> {
  const q = query(
    agendamentosCol(tenantId),
    where('profissionalId', '==', profissionalId),
    where('inicio', '>=', dayStart),
    where('inicio', '<', dayEnd)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Agendamento));
}

// ─── ADMIN / PLATAFORMA (Super Admin Only) ──────────────────────────────────

export async function listarTodosTenants(): Promise<TenantConfig[]> {
  const q = query(collection(db, 'tenants'), orderBy('criadoEm', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as TenantConfig));
}

export async function listarTodosUsuarios(): Promise<UserSnapshot[]> {
  const q = query(collection(db, 'users'), orderBy('criadoEm', 'desc'), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as UserSnapshot));
}

export async function alterarStatusTenant(tenantId: string, status: TenantConfig['status']) {
  const ref = doc(db, 'tenants', tenantId);
  await updateDoc(ref, { status, atualizadoEm: serverTimestamp() });
}

export interface UserSnapshot {
  id: string;
  email: string;
  nome?: string;
  papel: string;
  tenantId?: string;
  criadoEm: Timestamp;
}
