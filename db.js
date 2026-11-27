const { MongoClient, ObjectId } = require('mongodb');
const crypto = require('crypto');

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const nomeBanco = process.env.DB_NAME || 'lab_web';
const client = new MongoClient(uri);
let db;

async function conectar() {
  if (!db) {
    await client.connect();
    db = client.db(nomeBanco);
  }
  return db;
}

function gerarHash(senha) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function conferirSenha(senha, armazenada) {
  const [salt, hash] = armazenada.split(':');
  const teste = crypto.scryptSync(senha, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), teste);
}

function idValido(id) {
  return ObjectId.isValid(id);
}

async function cadastrarUsuario(nome, login, senha) {
  const d = await conectar();
  const existente = await d.collection('Usuarios').findOne({ Login: login });
  if (existente) return { ok: false, motivo: 'Esse login já está em uso.' };
  await d.collection('Usuarios').insertOne({
    Nome: nome,
    Login: login,
    Senha: gerarHash(senha),
  });
  return { ok: true };
}

async function autenticarUsuario(login, senha) {
  const d = await conectar();
  const usuario = await d.collection('Usuarios').findOne({ Login: login });
  if (!usuario) return null;
  return conferirSenha(senha, usuario.Senha) ? usuario : null;
}

async function cadastrarPost(titulo, resumo, conteudo) {
  const d = await conectar();
  return d.collection('Posts').insertOne({
    titulo,
    resumo,
    conteudo,
    data: new Date(),
  });
}

async function buscarPosts() {
  const d = await conectar();
  return d.collection('Posts').find().sort({ data: -1 }).toArray();
}

async function cadastrarCarro(marca, modelo, ano, qtde) {
  const d = await conectar();
  return d.collection('Carros').insertOne({
    Marca: marca,
    Modelo: modelo,
    Ano: Number(ano),
    Qtde_disponivel: Number(qtde),
  });
}

async function listarCarros() {
  const d = await conectar();
  return d.collection('Carros').find().sort({ Marca: 1, Modelo: 1 }).toArray();
}

async function atualizarCarro(id, marca, modelo, ano, qtde) {
  if (!idValido(id)) return null;
  const d = await conectar();
  return d.collection('Carros').updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        Marca: marca,
        Modelo: modelo,
        Ano: Number(ano),
        Qtde_disponivel: Number(qtde),
      },
    }
  );
}

async function removerCarro(id) {
  if (!idValido(id)) return null;
  const d = await conectar();
  return d.collection('Carros').deleteOne({ _id: new ObjectId(id) });
}

async function venderCarro(id) {
  if (!idValido(id)) return null;
  const d = await conectar();
  return d.collection('Carros').updateOne(
    { _id: new ObjectId(id), Qtde_disponivel: { $gt: 0 } },
    { $inc: { Qtde_disponivel: -1 } }
  );
}

module.exports = {
  cadastrarUsuario,
  autenticarUsuario,
  cadastrarPost,
  buscarPosts,
  cadastrarCarro,
  listarCarros,
  atualizarCarro,
  removerCarro,
  venderCarro,
};
