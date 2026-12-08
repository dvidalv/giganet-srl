import Link from 'next/link';
import {
	IoLocationOutline,
	IoMailOutline,
	IoCallOutline,
	IoLogoFacebook,
	IoLogoInstagram,
	IoLogoWhatsapp
} from 'react-icons/io5';
import Image from 'next/image';
import './Footer.css';
import logo from "@/public/logo.png";
import {
	CORREO_CONTACTO,
	WHATSAPP_CONTACTOS,
	WHATSAPP_PRINCIPAL,
	hrefWhatsapp,
} from '@/lib/siteContact';

function Footer() {

	return (
		<footer className="footer_modern">
			<div className="footer_container">
				{/* Column 1: Brand & About */}
				<div className="footer_column brand_column">
					<Image 
						src={logo} 
						alt="Giganet Logo" 
						width={170} 
						height={70} 
						style={{ width: 'auto', height: 'auto' }}
						className="footer_logo" 
						priority
						loading="eager"
					/>
					<p className="footer_description">
						Desarrollamos soluciones tecnológicas a tu medida. 
						Software personalizado y servicios de desarrollo para empresas y particulares.
					</p>
					<div className="footer_socials">
						<a href="https://www.facebook.com/Giganet.do/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><IoLogoFacebook /></a>
						<a href="https://www.instagram.com/giganet.do/" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><IoLogoInstagram /></a>
						<a href={hrefWhatsapp(WHATSAPP_PRINCIPAL.digits)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${WHATSAPP_PRINCIPAL.display}`}><IoLogoWhatsapp /></a>
					</div>
				</div>

				{/* Column 2: Quick Links */}
				<div className="footer_column links_column">
					<h3>Navegación</h3>
					<ul className="footer_links">
						<li><Link href="/#hero">Inicio</Link></li>
						<li><Link href="/#servicios">Servicios</Link></li>
						<li><Link href="/#especialidades">Especialidades</Link></li>
						<li><Link href="/planes">planes de facturación electrónica</Link></li>
						<li><Link href="/pathlab">PathLab Pro — planes</Link></li>
						<li><Link href="/#aplicaciones">Aplicaciones</Link></li>
						<li><Link href="/#clientes">Clientes</Link></li>
						<li><Link href="/contacto">Contacto</Link></li>
					</ul>
				</div>

				{/* Column 3: Contact Info (Existing improved) */}
				<div className="footer_column contact_column">
					<h3>Contáctanos</h3>
					<div className="contact_item">
						<IoLocationOutline className="contact_icon" />
						<div>
							<p className="contact_label">Dirección</p>
							<a 
								href="https://maps.app.goo.gl/XwcVqy64qceAJigcA" 
								target="_blank" 
								rel="noopener noreferrer"
								className="contact_text"
							>
								Calle 4 N. 16, Las Carolinas<br />
								La Vega, República Dominicana
							</a>
						</div>
					</div>
					
					<div className="contact_item">
						<IoCallOutline className="contact_icon" />
						<div>
							<p className="contact_label">Teléfonos</p>
						<div className="phone_links">
							{WHATSAPP_CONTACTOS.map((contacto) => (
								<a
									key={contacto.digits}
									href={hrefWhatsapp(contacto.digits)}
									target="_blank"
									rel="noopener noreferrer"
									className="contact_text"
								>
									{contacto.display} <IoLogoWhatsapp />
								</a>
							))}
						</div>
						</div>
					</div>

					<div className="contact_item">
						<IoMailOutline className="contact_icon" />
						<div>
							<p className="contact_label">Email</p>
							<a href={`mailto:${CORREO_CONTACTO}`} className="contact_text">{CORREO_CONTACTO}</a>
						</div>
					</div>
				</div>
			</div>

			<div className="footer_bottom">
				<div className="contenedor">
					<p>
						&copy; {new Date().getFullYear()} Giganet S.R.L. Todos los derechos reservados.
						<span className="footer_legal_sep" aria-hidden="true"> · </span>
						<Link href="/privacidad" className="footer_legal_link">Privacidad</Link>
					</p>
				</div>
			</div>
		</footer>
	);
}

export default Footer;
