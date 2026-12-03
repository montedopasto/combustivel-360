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

Em **Abastecimentos externos → Conferir fatura**, a conta autorizada escolhe o PDF do extrato detalhado Varsul. A leitura e a comparação arrancam automaticamente. Não existe tabela obrigatória de transcrição ou edição.

O resultado apresenta:

- **Registados:** linhas reconhecidas com correspondência por matrícula e data.
- **Não registados:** linhas reconhecidas sem correspondência disponível na aplicação, destacadas primeiro.
- **Não foi possível verificar:** datas ou matrículas que o leitor não conseguiu identificar de forma consistente. Nunca contam como faltas ou correspondências.

Se houver linhas ilegíveis, o resultado é explicitamente parcial. Os registos da aplicação sem correspondência ficam por verificar, porque uma linha ilegível pode corresponder a um deles. Não se pode concluir que toda a fatura foi conferida. O PDF original continua acessível durante a sessão para consultar os casos pendentes.

Cada registo só confirma uma ocorrência na fatura. Duas linhas com a mesma matrícula/data e apenas um abastecimento registado produzem uma linha em falta. Os litros não determinam a correspondência. Os registos efetivos incluem alterações e excluem anulações. A conferência não modifica registos ou existências.

A leitura utiliza PDF.js 4.10.38, Tesseract.js 6.0.1 e o modelo PaddleOCR gratuito já usado na aplicação. As células são recortadas conforme a inclinação da linha e são lidas com várias proporções. Matrículas incompletas e interpretações inconsistentes são separadas. Não se fazem aproximações por semelhança de matrícula nem se inventam caracteres. Uma matrícula completa já conhecida precisa de leitura repetida; uma matrícula nova exige também acordo do segundo leitor. Isto reduz erros, mas não garante leitura perfeita de scans.

O processamento é local no navegador: não se enviam PDFs ou imagens a serviços OCR nem se guardam no Drive ou no repositório. Apenas os campos reconhecidos chegam à comparação autenticada. É necessária Internet para carregar bibliotecas/modelos públicos. Limites: 15 MB, 10 páginas, 150 linhas, cinco minutos de leitura; existe botão de cancelamento. O formato de colunas está preparado para o extrato Varsul, não para qualquer fatura arbitrária. A leitura no navegador de produção precisa de validação com uma sessão real.

O backend `Invoice.gs` mantém o mesmo contrato de comparação por matrícula e data. Esta atualização do percurso automático altera apenas o frontend e não exige novas permissões Google.

### PDF conferido

O resultado principal é uma cópia do próprio PDF importado, com as páginas originais e uma coluna adicional à direita. Cada linha detetada tem uma indicação alinhada com a sua posição:

- **OK** (verde): existe abastecimento registado com a matrícula e data reconhecidas.
- **NÃO OK** (vermelho): não existe correspondência disponível na aplicação.
- **POR VERIFICAR** (amarelo): a data ou matrícula não foram lidas com consistência.

A aplicação apresenta o PDF e os botões **Abrir PDF conferido** e **Descarregar PDF conferido**. A coluna não tapa o conteúdo da fatura. Páginas de resumo e duplicados sem linhas de detalhe reconhecidas são conservadas sem classificações de abastecimento. Linhas não detetadas ficam sem marca, com esta limitação indicada no próprio ficheiro. Não se apresenta um caso ilegível como NÃO OK.

A geração usa pdf-lib 1.17.1 no dispositivo, sem custo ou envio do ficheiro a outro serviço. O PDF original permanece intacto. A cópia conferida só é guardada quando o utilizador a descarrega. A validação local de posicionamento usou as cinco páginas do exemplo, com marcas de teste, sem criar abastecimentos de produção. A validação integral com a sessão do utilizador no navegador de produção continua necessária.
