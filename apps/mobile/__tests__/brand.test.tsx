import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@fluxus-ui/native';
import { BrandCount, BrandHeader, BrandProgress } from '../src/ui/brand';
import { theme } from '../theme/alba';

const show = (node: React.ReactNode) =>
  render(
    <ThemeProvider theme={theme} mode="light">
      {node}
    </ThemeProvider>
  );

describe('BrandHeader (30/11)', () => {
  it('reads the logo, the eyebrow, the title and what goes inside', async () => {
    await show(
      <BrandHeader eyebrow="Bachillerato" title="Hola, Laura" subtitle="Cohorte 1">
        <BrandCount value={5} label="por revisar" />
      </BrandHeader>
    );
    expect(screen.getByLabelText('ALBA Futuro Educativo')).toBeTruthy();
    expect(screen.getByText('Bachillerato')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Hola, Laura' })).toBeTruthy();
    expect(screen.getByText('Cohorte 1')).toBeTruthy();
    expect(screen.getByLabelText('5 por revisar')).toBeTruthy();
  });

  it('says the share in figures, and never past the whole', async () => {
    await show(<BrandProgress value={14} max={12} text="14 de 12" label="Avance" />);
    expect(screen.getByText('100 %')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toBeTruthy();
    expect(screen.getByTestId('brand-progress-fill')).toHaveStyle({ width: '100%' });
  });

  it('shows nothing filled with nothing to do', async () => {
    await show(<BrandProgress value={0} max={0} text="0 de 0" label="Avance" />);
    expect(screen.getByText('0 %')).toBeTruthy();
  });
});
