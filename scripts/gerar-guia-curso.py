"""Gera a apostila pública introdutória. Requer reportlab apenas no computador de edição."""
from pathlib import Path
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, KeepTogether
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'frontEnd/materiais/guia-inicial-barbeiro-el-lobo.pdf'
FONT = Path('/usr/share/fonts/truetype/dejavu')
pdfmetrics.registerFont(TTFont('Guia', str(FONT/'DejaVuSans.ttf')))
pdfmetrics.registerFont(TTFont('GuiaBold', str(FONT/'DejaVuSans-Bold.ttf')))
pdfmetrics.registerFontFamily('Guia', normal='Guia', bold='GuiaBold')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle('TextoGuia', fontName='Guia', fontSize=10.5, leading=16, textColor=colors.HexColor('#24261f'), spaceAfter=11))
styles.add(ParagraphStyle('TituloGuia', fontName='GuiaBold', fontSize=27, leading=33, textColor=colors.HexColor('#393018'), spaceAfter=20))
styles.add(ParagraphStyle('SubGuia', fontName='GuiaBold', fontSize=13, leading=18, textColor=colors.HexColor('#65511f'), spaceBefore=9, spaceAfter=8))
styles.add(ParagraphStyle('CapaTitulo', fontName='GuiaBold', fontSize=34, leading=42, textColor=colors.HexColor('#dfbd54'), spaceAfter=24))
styles.add(ParagraphStyle('CapaTexto', fontName='Guia', fontSize=12, leading=20, textColor=colors.HexColor('#e4dfce'), spaceAfter=16))
styles.add(ParagraphStyle('CaixaGuia', fontName='Guia', fontSize=10, leading=15, backColor=colors.HexColor('#f1ebd8'), borderPadding=12, spaceBefore=9, spaceAfter=19))

def pagina(canvas, doc):
    w,h = doc.pagesize
    canvas.saveState()
    if doc.page == 1:
        canvas.setFillColor(colors.HexColor('#11130e')); canvas.rect(0,0,w,h,fill=1,stroke=0)
        canvas.setStrokeColor(colors.HexColor('#a4893b')); canvas.rect(30,30,w-60,h-60,fill=0,stroke=1)
    else:
        canvas.setFillColor(colors.HexColor('#11130e')); canvas.rect(0,h-55,w,55,fill=1,stroke=0)
        canvas.setFillColor(colors.HexColor('#dfbd54')); canvas.setFont('GuiaBold',10); canvas.drawString(46,h-33,'EL LOBO  /  PRIMEIROS PASSOS NA BARBEARIA')
    canvas.setFillColor(colors.HexColor('#9e8a4b')); canvas.setFont('Guia',8)
    canvas.drawString(46,24,'Material introdutório de apoio · Diego de Pádua')
    canvas.drawRightString(w-46,24,f'{doc.page:02d}')
    canvas.restoreState()

def p(text): return Paragraph(text, styles['TextoGuia'])
def sub(title, text): return [Paragraph(title,styles['SubGuia']),p(text)]
def cap(n,title): return [PageBreak(),Paragraph(f'{n:02d} / FUNDAMENTOS',styles['SubGuia']),Paragraph(title,styles['TituloGuia'])]

story=[Spacer(1,15),Image(str(ROOT/'frontEnd/images/logo-el-lobo.png'),width=140,height=140),Spacer(1,24),Paragraph('Primeiros passos<br/>na barbearia',styles['CapaTitulo']),Paragraph('Máquinas, tesouras, produtos e cuidados para começar a entender a profissão.',styles['CapaTexto']),Spacer(1,18),Paragraph('<b>Com Diego de Pádua</b><br/>Mais de 10 anos de experiência na barbearia.',styles['CapaTexto']),Paragraph('Este guia é uma introdução teórica. Não substitui orientação profissional, treinamento supervisionado ou as instruções dos fabricantes.',styles['CapaTexto']),Paragraph('Duração, formato e programação das aulas serão informados diretamente por Diego. Este material não constitui certificado.',styles['CapaTexto'])]
story+=cap(1,'Conheça suas máquinas')
story+=[p('Antes de pensar em velocidade, entenda a função de cada ferramenta. Equipamentos parecidos podem ter usos e limites diferentes.')]
story+=sub('Máquina de corte (clipper)','É usada para reduzir comprimento e construir o corte. Pode trabalhar com pentes e alavanca, conforme o modelo. Potência, formato da lâmina e indicação de uso variam entre fabricantes.')
story+=sub('Máquina de acabamento (trimmer)','Ajuda a desenhar contornos e fazer detalhes. O fato de cortar mais rente não significa que deva receber mais pressão. Ajustes de lâmina e técnicas de contato com a pele exigem orientação.')
story+=sub('Aparelho de lâmina em tela (shaver)','Alguns profissionais o utilizam em finalizações bem rentes. Ele não substitui automaticamente uma máquina de corte e não é indicado para todo comprimento ou condição da pele.')
story+=sub('Antes de ligar','Inspecione cabo, carregador, encaixe das peças e estado das lâminas. Use somente os acessórios indicados para o equipamento. Se houver dano, aquecimento anormal ou ruído incomum, interrompa o uso e verifique o manual ou a assistência técnica.')
story+=[Paragraph('<b>Exercício:</b> identifique os modelos disponíveis e encontre, no manual de cada um, a função, o modo de limpeza e a indicação de lubrificação.',styles['CaixaGuia'])]
story+=cap(2,'Pentes e alavanca: entenda a referência')
story+=sub('O pente é uma referência, não uma promessa','A numeração e a altura nominal dos pentes podem variar. Confira a medida em milímetros e a compatibilidade no próprio acessório ou no manual. Não assuma que o mesmo número produz o mesmo resultado em qualquer máquina.')
story+=sub('O que a alavanca muda','Em equipamentos que a possuem, a alavanca altera a posição relativa das lâminas e a aproximação do corte. O efeito exato depende do modelo. Saiba identificar as posições antes de tentar combinar transições.')
story+=sub('Sentido de crescimento e textura','O resultado também depende da direção de crescimento, densidade e textura do cabelo. Observar essas características ajuda a planejar o trabalho; copiar apenas um número de pente não garante um acabamento igual.')
story+=sub('Comece pelo controle','Aprenda primeiro a identificar a ferramenta e a planejar a sequência. Exercícios de movimento e transição devem ser orientados por um profissional, preferencialmente em material de treino adequado antes de atender alguém.')
story+=[Paragraph('<b>Pergunte ao professor:</b> qual é a medida real deste pente? O que muda ao movimentar a alavanca? Como reconhecer a direção de crescimento?',styles['CaixaGuia'])]
story+=cap(3,'Tesouras: função, postura e cuidado')
story+=sub('Tesoura de corte','Tem como função principal cortar comprimento e construir linhas e formas. Existem diferentes tamanhos e geometrias. A escolha depende da técnica e da adaptação do profissional, não apenas da aparência da peça.')
story+=sub('Tesoura de desbaste','Possui dentes para retirar parte dos fios a cada fechamento. Quantidade de dentes, posição e área de aplicação mudam o resultado. Usá-la sem planejamento pode criar falhas; a técnica precisa de orientação.')
story+=sub('Ergonomia antes da pressa','Observe o encaixe dos dedos, a tensão da mão e a posição do punho e do corpo. Evite força desnecessária. Ajuste de tensão e manutenção devem seguir a orientação do fabricante ou de profissional qualificado.')
story+=sub('Guardar também é cuidar','Transporte a tesoura protegida, mantenha-a fora do alcance de crianças e evite quedas. Limpe e conserve conforme o material e as instruções do fabricante. Não use tesouras de corte para tarefas que danifiquem o fio.')
story+=[Paragraph('<b>Exercício de observação:</b> compare uma tesoura reta e uma de desbaste. Explique a função de cada uma sem ainda executar cortes em pessoas.',styles['CaixaGuia'])]
story+=cap(4,'Produtos: escolha pela função')
story+=sub('Limpeza e condicionamento','Shampoos e condicionadores têm funções e modos de aplicação diferentes. Leia o rótulo e respeite finalidade, quantidade indicada, tempo de contato e necessidade de enxágue. Produto profissional também precisa de uso correto.')
story+=sub('Finalização','Pomadas, ceras, pastas e outros finalizadores podem oferecer níveis diferentes de fixação, brilho e textura. A escolha depende do resultado desejado e das características do cabelo. Mais produto não significa melhor resultado.')
story+=sub('Produtos para barba e pele','Produtos de barbear, pós-barba e cuidados com a barba não são intercambiáveis. Confirme a indicação de uso e as advertências. Não aplique produtos sobre áreas lesionadas ou irritadas; diante de reação, interrompa o procedimento e oriente a pessoa a buscar avaliação apropriada.')
story+=sub('Rótulo, validade e armazenamento','Mantenha identificação e validade acessíveis. Evite recipientes sem identificação e misturas caseiras. Guarde cada item conforme orientação do fabricante e não prometa tratar problemas de pele ou couro cabeludo.')
story+=[Paragraph('<b>Checklist:</b> finalidade • advertências • validade • modo de usar • armazenamento. Se não conseguir responder, não improvise.',styles['CaixaGuia'])]
story+=cap(5,'Uma bancada organizada é parte do serviço')
story+=sub('Limpeza não é o mesmo que desinfecção','Remover resíduos é uma etapa diferente de reduzir microrganismos. Esterilização é outro processo. Siga as exigências sanitárias locais, os procedimentos apropriados a cada material e as instruções dos fabricantes; não trate esses termos como sinônimos.')
story+=sub('Cuidados com equipamentos','Desligue e, quando indicado pelo fabricante, desconecte o equipamento antes da limpeza. Não mergulhe aparelhos elétricos em líquidos sem indicação expressa. Lubrificação e higienização têm funções diferentes e devem respeitar o manual.')
story+=sub('Produtos e descartáveis','Não misture saneantes nem invente diluições ou tempos de contato. Materiais descartáveis não devem ser reutilizados. O manejo e descarte de lâminas e outros perfurocortantes exigem recipiente e rotina adequados às regras locais.')
story+=sub('Prepare o espaço','Separe materiais limpos dos utilizados, mantenha superfícies organizadas e preserve a higiene das mãos. Antes de atender, confirme que você tem os itens necessários e conhece os procedimentos de segurança.')
story+=[Paragraph('<b>Regra de ouro:</b> quando houver dúvida sobre segurança, produto ou equipamento, pare e consulte o professor, o manual ou a orientação sanitária aplicável.',styles['CaixaGuia'])]
story+=cap(6,'Seu próximo passo: entender, observar e praticar')
story+=sub('1. Entender','Revise a função das ferramentas, as diferenças entre produtos e as rotinas de cuidado. Anote o que ainda não está claro.')
story+=sub('2. Observar','Converse com o professor sobre como analisar o cabelo, ouvir o cliente e planejar um corte. Técnica, higiene e comunicação fazem parte do mesmo atendimento.')
story+=sub('3. Praticar com orientação','Evolua com acompanhamento profissional e material de treino adequado. A proposta e a organização das atividades do curso serão combinadas diretamente com Diego.')
story+=sub('Perguntas para revisar','Qual a diferença entre clipper e trimmer? Por que confirmar a medida do pente? Para que serve uma tesoura de desbaste? Como decidir se um produto é adequado? O que diferencia limpeza e desinfecção?')
story+=[Spacer(1,10),Paragraph('<b>Bora trocar uma ideia?</b><br/>Conheça o curso e registre seu interesse em <link href="https://ellobobarbershop.com/curso.html" color="#705919">ellobobarbershop.com/curso.html</link>.<br/>WhatsApp do Diego: (11) 95175-2200.',styles['CaixaGuia']),p('Conteúdo introdutório preparado para a proposta de aprendizagem da EL LOBO. Consulte Diego de Pádua para conhecer as aulas, a duração e o formato quando forem definidos.')]
OUT.parent.mkdir(parents=True,exist_ok=True)
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),rightMargin=46,leftMargin=46,topMargin=80,bottomMargin=50,title='Primeiros passos na barbearia — EL LOBO',author='EL LOBO · Diego de Pádua')
doc.build(story,onFirstPage=pagina,onLaterPages=pagina)
print(OUT)
