# Abastecimentos externos — conferência com a fatura

Os próprios colaboradores registam abastecimentos feitos em postos externos através do menu **Abastecimentos externos**. O formulário exige apenas a **data da guia**, a **matrícula ou identificação do veículo**. O servidor acrescenta automaticamente o autor e a data/hora do lançamento, sem pedir preço, custo, fornecedor, quilómetros ou número da guia. A data de abastecimento pode ser anterior ao lançamento; datas futuras e inexistentes são rejeitadas. Não se pedem nem registam litros nos novos abastecimentos externos.

## Fotografias e manuscritos

É possível escolher/fotografar uma única guia, selecionar com o dedo a zona da data ou matrícula e pedir a leitura desse campo. As leituras são **propostas editáveis**: confirmar/corrigir e escolher **Utilizar valor confirmado** para preencher o formulário. Ao terminar, escolher **Concluir**, rever os dois campos e assinalar a confirmação antes de registar. O preenchimento manual está sempre disponível.

A leitura de manuscritos é experimental. Na fotografia real fornecida, a data e a matrícula não foram reconhecidas com segurança e os algarismos da quantidade foram inicialmente lidos incorretamente. Por isso, não foi validada uma extração automática fiável desta guia. Não se deve registar um valor sem o comparar com o papel. A interface avisa e exige confirmação; o reconhecimento não envia um abastecimento automaticamente.

As fotografias são processadas apenas na memória do dispositivo e libertadas ao fechar o leitor ou sair da página. Não são anexadas, enviadas ao servidor nem guardadas no Drive/Sheets ou armazenamento persistente da aplicação. O navegador pode descarregar/cachear ficheiros públicos do motor OCR, conforme descrito em FOTOGRAFIAS.md.

## Consulta e exportações

O Responsável e o Administrador têm, nessa mesma área, uma consulta com **data inicial e data final**, veículo e colaborador. As datas são inclusivas e referem-se ao dia do abastecimento da guia, não ao dia de lançamento na aplicação. São apresentados o detalhe (data, veículo e autor), quantidade de registos e totais por veículo. Excel e PDF respeitam os filtros **aplicados**; depois de mudar as datas, escolher **Aplicar datas e filtros** antes de exportar.

Registos iguais em data e veículo são sinalizados para conferência. A marca não prova duplicação nem exclui registos automaticamente: podem existir dois abastecimentos legítimos iguais no mesmo dia. Como não se guarda o número da guia, não é possível identificar inequivocamente a repetição do mesmo documento quando é lançado com outro identificador de operação. Os reenvios do mesmo pedido mantêm o identificador e nunca criam uma segunda linha.

O Administrador pode anular um registo mediante justificação. A anulação é uma nova linha, conserva o original e retira-o dos totais. Para corrigir, anular e lançar os dados certos. O Responsável consulta/exporta mas não anula. O Colaborador apenas regista; não pode consultar os abastecimentos dos restantes utilizadores nem exportar relatórios.

## Dados e atualização

O backend acrescenta a folha privada **ABASTECIMENTOS_EXTERNOS**, criada automaticamente sob bloqueio no primeiro registo. Não é necessário executar novamente a instalação. Cabeçalhos: ID, Tipo, Data do abastecimento, Veículo / matrícula, Litros, Colaborador, Data do registo, Referência, Motivo, JSON.

A coluna antiga **Litros** é mantida por compatibilidade e fica vazia nos novos registos. Quantidades anteriores não são apagadas, mas não aparecem na consulta nem nas exportações externas.

Esta folha é um livro de registos independente, com identificador único de operação, impressão do pedido, `LockService`, validação de sessão/permissões após obter o bloqueio e uma única linha como ponto de confirmação. Uma resposta interrompida pode ser repetida com o mesmo ID. A interface conserva o tipo de operação pendente para distinguir abastecimentos internos, externos e anulações, inclusive após recarregar o separador.

**Não há movimentos de stock nem custos** associados a estas linhas: não alteram o Trolho, Monte Ruivo, os custos médios, previsões de reposição ou gráficos dos depósitos. A conferência externa encontra-se na área própria, separada dos relatórios internos existentes. O email mensal dos depósitos continua a referir-se aos depósitos; os abastecimentos externos são exportados na consulta própria para validar a fatura.

Para instalação nova, incluir também `backend/External.gs` (ou juntar os sete módulos no editor, pela ordem documentada). Para atualizar uma instalação existente, carregar o código atualizado e publicar uma versão nova da **mesma implementação**; atualizar o frontend pelo GitHub Pages. As permissões Google não mudam.

## Validação efetuada

- Testes automáticos: perfis, registo sem litros e sem alterar stocks, datas válidas/passadas, rejeição de datas futuras, identificação, conservação de quantidades históricas, deduplicação e recuperação de uma resposta interrompida, criação idempotente da folha, filtros por datas/veículo/autor, tabelas de exportação, anulações e possíveis repetições.
- Google Apps Script real: geração de PDF (42 546 bytes) e XLSX (7 073 bytes) para um período sem registos; assinaturas dos formatos verificadas. A folha temporária de exportação foi enviada para o lixo e a função temporária de verificação foi removida antes da publicação. Não foram criados abastecimentos fictícios na produção.
- Os detalhes e totais com registos foram validados com adaptadores locais, sem inserir dados fictícios na folha real.
- Leitor testado com a fotografia da guia enviada. A escrita à mão não teve leitura fiável; permanece necessária a revisão/preenchimento manual.

Atualização de 05/11/2026: formulário e leitor apenas com data e identificação; relatórios/exportações sem litros. O ensaio gratuito no Google Docs leu a matrícula AR-72-02 mas errou a data, pelo que não foi integrado. Os ficheiros temporários desse ensaio foram eliminados. Não foi ativada faturação.

## Importar fatura e conferir

A área externa, exclusiva da conta autorizada, permite importar o PDF do extrato detalhado Varsul. A leitura é local no navegador, com PDF.js 4.10.38, Tesseract.js 6.0.1 e o modelo gratuito PaddleOCR já usado na aplicação. Não se enviam PDFs ou imagens a serviços OCR. É necessária Internet para carregar as bibliotecas públicas. Limites: 15 MB, 10 páginas e 150 linhas por comparação.

1. Escolher **Importar fatura para conferência**.
2. Aguardar a proposta de linhas. Abrir **Ver PDF original** para conferir cada data, matrícula e quantidade. Corrigir campos, retirar totais ou duplicados e acrescentar eventuais linhas omitidas.
3. Confirmar o período completo da fatura (por exemplo, o mês), o número de linhas e a soma dos litros. A leitura de digitalizações é assistida e pode falhar; nunca constitui uma validação contabilística automática.
4. Confirmar a revisão e selecionar **CONFERIR COM A APLICAÇÃO**.

O servidor compara apenas os registos externos efetivos no período, incluindo alterações e excluindo anulações. Cada registo só pode confirmar uma linha. Mostra correspondências e ausências por matrícula e data, respeitando o número de ocorrências. Não cria nem altera movimentos, não modifica depósitos e não guarda a fatura ou o resultado. O módulo `Invoice.gs` deve integrar o backend.

O formato de colunas está preparado para o extrato Varsul, não para qualquer fatura arbitrária. Na amostra digitalizada de cinco páginas, a extração local encontrou 49 linhas de detalhe nas páginas 2 e 3; subsistiram erros de OCR em datas, matrículas e quantidades. A revisão é obrigatória. A execução no navegador de produção e a conferência com uma sessão real ainda precisam de validação pelo utilizador. Não foi carregada a fatura de exemplo no repositório.

### Critério de conferência

A correspondência é feita **exclusivamente por matrícula normalizada e data do abastecimento**. Os litros da fatura são opcionais e informativos; uma diferença de litros não impede que o abastecimento seja identificado como registado. Cada linha consome uma correspondência, para que duas linhas na fatura e apenas um registo produzam um abastecimento **Não registado na aplicação**. As linhas não registadas são destacadas e aparecem primeiro. Os registos da aplicação sem linha correspondente também são apresentados. A revisão prévia obrigatória incide nas datas, matrículas e número de linhas.
