const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORTA = process.env.PORT || 80;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));

app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/media', express.static(path.join(__dirname, 'media')));

const pagina = (nome) => (req, res) =>
  res.sendFile(nome, { root: __dirname });

app.get(/^\/([\w-]+\.html)$/, (req, res, next) => {
  res.sendFile(req.params[0], { root: __dirname }, (erro) => {
    if (erro && !res.headersSent) next();
  });
});

const seguro = (fn) => (req, res) =>
  fn(req, res).catch((erro) => {
    console.error(erro);
    res.status(500).send('Erro interno no servidor. Verifique se o MongoDB está rodando.');
  });

app.get('/', pagina('projects.html'));

app.get('/cadastra', pagina('Cadastro.html'));
app.post(
  '/cadastra',
  seguro(async (req, res) => {
    const { nome, login, senha } = req.body;
    if (!nome || !login || !senha) {
      return res.render('resposta', {
        sucesso: false,
        titulo: 'Cadastro não realizado',
        mensagem: 'Preencha todos os campos.',
        voltar: '/cadastra',
        proximo: null,
      });
    }
    const resultado = await db.cadastrarUsuario(nome, login, senha);
    res.render('resposta', {
      sucesso: resultado.ok,
      titulo: resultado.ok ? 'Cadastro realizado!' : 'Cadastro não realizado',
      mensagem: resultado.ok
        ? `Usuário ${nome} cadastrado com sucesso.`
        : resultado.motivo,
      voltar: '/cadastra',
      proximo: resultado.ok ? { texto: 'Ir para o login', url: '/login' } : null,
    });
  })
);

app.get('/login', pagina('Login.html'));
app.post(
  '/login',
  seguro(async (req, res) => {
    const { login, senha } = req.body;
    const usuario = login && senha ? await db.autenticarUsuario(login, senha) : null;
    res.render('resposta', {
      sucesso: !!usuario,
      titulo: usuario ? 'Login realizado!' : 'Falha no login',
      mensagem: usuario
        ? `Bem-vindo(a), ${usuario.Nome}!`
        : 'Login ou senha incorretos.',
      voltar: '/login',
      proximo: usuario ? { texto: 'Gerenciar carros', url: '/carros/gerencia' } : null,
    });
  })
);

app.get(
  '/blog',
  seguro(async (req, res) => {
    const posts = await db.buscarPosts();
    res.render('blog', { posts });
  })
);

app.get('/cadastrar_post', pagina('cadastrar_post.html'));
app.post(
  '/cadastrar_post',
  seguro(async (req, res) => {
    const { titulo, resumo, conteudo } = req.body;
    if (titulo && resumo && conteudo) {
      await db.cadastrarPost(titulo, resumo, conteudo);
    }
    res.redirect('/blog');
  })
);

app.get(
  '/carros',
  seguro(async (req, res) => {
    const carros = await db.listarCarros();
    res.render('carros', { carros });
  })
);

app.get(
  '/carros/gerencia',
  seguro(async (req, res) => {
    const carros = await db.listarCarros();
    res.render('gerencia', { carros });
  })
);

app.post(
  '/carros/novo',
  seguro(async (req, res) => {
    const { marca, modelo, ano, qtde } = req.body;
    if (marca && modelo && ano && qtde !== undefined) {
      await db.cadastrarCarro(marca, modelo, ano, Math.max(0, Number(qtde)));
    }
    res.redirect('/carros/gerencia');
  })
);

app.post(
  '/carros/:id/atualizar',
  seguro(async (req, res) => {
    const { marca, modelo, ano, qtde } = req.body;
    await db.atualizarCarro(req.params.id, marca, modelo, ano, Math.max(0, Number(qtde)));
    res.redirect('/carros/gerencia');
  })
);

app.post(
  '/carros/:id/remover',
  seguro(async (req, res) => {
    await db.removerCarro(req.params.id);
    res.redirect('/carros/gerencia');
  })
);

app.post(
  '/carros/:id/vender',
  seguro(async (req, res) => {
    await db.venderCarro(req.params.id);
    const origem = req.get('Referer') || '';
    res.redirect(origem.includes('/carros/gerencia') ? '/carros/gerencia' : '/carros');
  })
);

app.listen(PORTA, '0.0.0.0', () => {
  console.log('Servidor iniciado.');
});
